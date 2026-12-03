import React, { Suspense, lazy } from 'react';
import type { ShareModalProps } from './ShareModalContent';

export type { ShareModalProps };

const ShareModalContent = lazy(() => import('./ShareModalContent'));

export const ShareModal: React.FC<ShareModalProps> = (props) => {
  if (!props.isOpen) return null;

  return (
    <Suspense fallback={null}>
      <ShareModalContent {...props} />
    </Suspense>
  );
};
