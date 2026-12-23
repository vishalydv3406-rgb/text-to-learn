if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");
function add(parent, tag, text) {
  const node = document.createElement(tag);
  node.textContent = text || "";
  parent.append(node);
  return node;
}
async function openBooks() {
  const main = document.querySelector("main");
  const cache = await caches.open("ttl-books");
  const requests = await cache.keys();
  if (!requests.length)
    add(main, "p", "Save prepared lessons from Learning studio to read here.");
  for (const request of requests) {
    const book = await (await cache.match(request)).json();
    const article = add(main, "article");
    add(article, "h2", book.title);
    for (const l of book.lessons) {
      const panel = add(article, "details");
      add(panel, "summary", l.title);
      add(panel, "p", l.text);
      if (l.code) add(panel, "pre", l.code);
      add(panel, "p", l.exercise);
      for (const q of l.quiz || []) {
        add(panel, "h3", q.question);
        const result = add(panel, "p");
        q.options.forEach(
          (o, i) =>
            (add(panel, "button", o).onclick = () =>
              (result.textContent =
                (i === q.answer ? "Correct · " : "Try again · ") +
                q.explanation)),
        );
      }
    }
    add(article, "button", "Remove offline copy").onclick = async () => {
      await cache.delete(request);
      article.remove();
    };
  }
}
openBooks().catch(() => add(document.body, "p", "Device storage unavailable."));
