/** Oferece um texto como arquivo para baixar. */
export function downloadFile(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // O Safari ainda lê o endereço depois do clique.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
