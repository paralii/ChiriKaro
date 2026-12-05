import axios from 'axios';

export async function uploadToSignedUrl(uploadUrl: string, file: File) {
  try {
    await axios.put(uploadUrl, file, { headers: { 'Content-Type': file.type } });
  } catch {
    throw new Error('The file could not be uploaded to secure storage. Try again.');
  }
}
export async function openDocumentInNewTab(loadDocument: () => Promise<Blob>) {
  const tab = window.open('about:blank', '_blank');
  if (!tab) throw new Error('Allow pop-ups to open this document.');
  try {
    const url = URL.createObjectURL(await loadDocument());
    tab.opener = null;
    tab.location.replace(url);
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (error) {
    tab.close();
    throw error;
  }
}
