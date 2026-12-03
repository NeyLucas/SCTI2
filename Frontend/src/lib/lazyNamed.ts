import { lazy, type ComponentType, type LazyExoticComponent } from "react";

export function lazyNamed<
  TModule extends Record<string, any>,
  TKey extends keyof TModule
>(
  loader: () => Promise<TModule>,
  exportName: TKey
): LazyExoticComponent<
  TModule[TKey] extends ComponentType<any> ? TModule[TKey] : never
> {
  return lazy(async () => {
    const mod = await loader();
    return { default: mod[exportName] };
  });
}
