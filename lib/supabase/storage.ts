import { createClient } from '@/utils/supabase/client';

async function resolveStorageAccessUrl(
  supabase: ReturnType<typeof createClient>,
  filePath: string
): Promise<string> {
  try {
    const { data: signedData } = await supabase.storage
      .from('receipts')
      .createSignedUrl(filePath, 60 * 60 * 24 * 7);
    if (signedData?.signedUrl) {
      return signedData.signedUrl;
    }
  } catch {}
  return filePath;
}

export async function uploadReceiptImage(file: File): Promise<{ url: string | null; error: string | null }> {
  try {
    const supabase = createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return { url: null, error: 'Authentication required to upload receipt' };
    }

    const ext = file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'jpg';
    const fileName = `receipt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const filePath = `${user.id}/receipts/${fileName}`;

    const { error } = await supabase.storage
      .from('receipts')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
      });

    if (error) {
      return { url: null, error: error.message };
    }

    const url = await resolveStorageAccessUrl(supabase, filePath);
    return { url, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to upload receipt';
    return { url: null, error: message };
  }
}

export async function uploadLoanDocument(file: File, borrowerId: string): Promise<{ url: string | null; error: string | null }> {
  try {
    const supabase = createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return { url: null, error: 'Authentication required to upload document' };
    }

    const ext = file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'pdf';
    const safeBorrowerId = borrowerId.replace(/[^a-zA-Z0-9_-]/g, '');
    const fileName = `doc_${safeBorrowerId}_${Date.now()}.${ext}`;
    const filePath = `${user.id}/documents/${fileName}`;

    const { error } = await supabase.storage
      .from('receipts')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
      });

    if (error) {
      return { url: null, error: error.message };
    }

    const url = await resolveStorageAccessUrl(supabase, filePath);
    return { url, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to upload document';
    return { url: null, error: message };
  }
}
