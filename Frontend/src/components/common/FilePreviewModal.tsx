import { Suspense, lazy } from 'react';
import type { FilePreviewModalProps } from './FilePreviewModalContent';

export type { FilePreviewModalProps };

const FilePreviewModalContent = lazy(() => import('./FilePreviewModalContent'));

export function FilePreviewModal(props: FilePreviewModalProps) {
  if (!props.isOpen || !props.url) return null;

  return (
    <Suspense fallback={null}>
      <FilePreviewModalContent {...props} />
    </Suspense>
  );
}
