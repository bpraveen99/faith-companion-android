// Dedicated Web Worker for fast non-blocking keyword search across loaded/downloaded Bible books
self.onmessage = (event) => {
  const { query, booksData, limit = 60 } = event.data || {};
  const q = String(query || '').trim().toLowerCase();
  if (!q || !booksData || typeof booksData !== 'object') {
    self.postMessage({ query: q, results: [] });
    return;
  }

  const results = [];
  for (const [osis, book] of Object.entries(booksData)) {
    if (!book?.chapters) continue;
    for (const [chNum, versesObj] of Object.entries(book.chapters)) {
      for (const [vNum, text] of Object.entries(versesObj || {})) {
        if (String(text).toLowerCase().includes(q)) {
          results.push({
            id: `${osis}.${chNum}.${vNum}`,
            osis,
            bookName: book.name || book.englishName || osis,
            chapter: Number(chNum),
            verse: Number(vNum),
            text: String(text),
          });
          if (results.length >= limit) {
            self.postMessage({ query: q, results });
            return;
          }
        }
      }
    }
  }

  self.postMessage({ query: q, results });
};
