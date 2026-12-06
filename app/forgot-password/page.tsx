'use client';

import React, { Suspense } from 'react';
import { UnifiedAuthContainer } from '@/app/login/page';
import { PRBrandLoader } from '@/components/ui/pr-brand-loader';

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<PRBrandLoader variant="compact" theme="light" />}>
      <UnifiedAuthContainer defaultMode="forgot" />
    </Suspense>
  );
}
