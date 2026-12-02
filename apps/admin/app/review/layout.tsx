import { CmsShell } from '@/components/cms-shell';
import { requireEditor } from '@/lib/auth';

export const instant = false;

/** T034: reviewers and admins only. */
export default async function ReviewLayout({ children }: LayoutProps<'/review'>) {
  const editor = await requireEditor(['reviewer', 'admin']);
  return <CmsShell editor={editor}>{children}</CmsShell>;
}
