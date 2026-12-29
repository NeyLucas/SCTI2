export const ALLOWED_RESOURCE_ACTIONS: Record<string, string[]> = {
  dashboard: ['view'],
  notices: ['view', 'create', 'edit', 'delete'],
  messages: ['view'],
  tasks: ['view', 'create', 'edit', 'delete'],
  reminders: ['view'],
  users: ['view', 'create', 'edit', 'delete'],
  contracts: ['view', 'create', 'edit', 'delete'],
  printing: ['view', 'create', 'edit', 'delete'],
  inventory: ['view', 'create', 'edit', 'delete'],
  terms: ['view', 'attach_signed', 'edit', 'return', 'delete'],
  network: ['view', 'create', 'edit', 'delete'],
  passwords: ['view', 'create', 'edit', 'delete'],
  wifis: ['view', 'create', 'edit', 'delete'],
  knowledge: ['view', 'create', 'edit', 'delete'],
  links: ['view', 'create', 'edit', 'delete'],
  tools: ['view', 'create', 'edit', 'delete'],
  files: ['view', 'create', 'edit', 'delete'],
  settings_identity: ['view', 'edit'],
  settings_policies: ['view', 'edit'],
  settings: ['view', 'edit'],
  base_registers: ['view'],
  departments: ['view', 'create', 'edit', 'delete'],
  branches: ['view', 'create', 'edit', 'delete'],
  base_categories: ['view', 'create', 'edit', 'delete'],
  priority_management: ['view', 'create', 'edit', 'delete'],
  settings_diagnostic: ['view'],
};

/**
 * Sanitizes a raw RBAC permissions object against ALLOWED_RESOURCE_ACTIONS.
 * Drops unknown resources/actions, deduplicates actions, and clears actions
 * when the resource supports 'view' and 'view' is missing.
 */
export function sanitizePermissions(raw: unknown): Record<string, string[]> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }

  const sanitized: Record<string, string[]> = {};
  const entries = Object.entries(raw as Record<string, unknown>);

  for (const [resource, actions] of entries) {
    if (!Object.prototype.hasOwnProperty.call(ALLOWED_RESOURCE_ACTIONS, resource)) {
      continue;
    }
    const allowed = ALLOWED_RESOURCE_ACTIONS[resource];
    if (!Array.isArray(allowed)) continue;

    if (!Array.isArray(actions)) {
      sanitized[resource] = [];
      continue;
    }

    const filtered = Array.from(
      new Set(
        actions.filter(
          (action): action is string =>
            typeof action === 'string' && allowed.includes(action)
        )
      )
    );

    if (allowed.includes('view') && !filtered.includes('view')) {
      sanitized[resource] = [];
    } else {
      sanitized[resource] = filtered;
    }
  }

  return sanitized;
}
