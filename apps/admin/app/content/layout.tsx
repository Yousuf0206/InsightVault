import { CmsShell } from '@/components/cms-shell';
import { requireEditor } from '@/lib/auth';

// Editor-only, per-request pages: opt out of instant-navigation / static-shell validation
// (Next.js Cache Components). See node_modules/next/dist/docs/.../instant.md.
export const instant = false;

export default async function ContentLayout({ children }: LayoutProps<'/content'>) {
  const editor = await requireEditor();
  return <CmsShell editor={editor}>{children}</CmsShell>;
}
