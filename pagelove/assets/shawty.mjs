const ICONS = {
  copy: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icon"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>',
  check: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icon"><path d="M20 6 9 17l-5-5"/></svg>',
};

function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function setStatus(el, message, type = "") {
  el.textContent = message;
  el.className = "status" + (type ? ` ${type}` : "");
}

async function copy(button, text) {
  try {
    await navigator.clipboard.writeText(text);
    const original = button.innerHTML;
    button.innerHTML = ICONS.check;
    setTimeout(() => (button.innerHTML = original), 1500);
  } catch {
    button.setAttribute("aria-label", "Couldn't copy");
  }
}

// Intercept the shorten form and POST a LongURL microdata item directly to the
// private data document. The platform's schema defaults fill in owner, created
// and (when omitted) a unique short code.
const form = document.getElementById("shorten-form");
if (form) {
  const status = document.getElementById("form-status");
  const submit = document.getElementById("submit-button");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    submit.disabled = true;
    setStatus(status, "Shortening…");

    const url = form.url.value.trim();
    const code = form.code.value.trim();
    let body = `<li itemscope itemtype="urn:LongURL"><meta itemprop="url" content="${esc(url)}">`;
    if (code) body += `<meta itemprop="code" content="${esc(code)}">`;
    body += "</li>";

    try {
      const res = await fetch("/data/links.html", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "text/html",
          "Range": "selector=#links; placement=prepend",
          "Accept": "text/html",
        },
        body,
      });
      if (!res.ok) {
        const text = await res.text();
        const doc = new DOMParser().parseFromString(text, "text/html");
        const message = doc.querySelector('[itemprop="message"]')?.textContent || `Request failed (${res.status})`;
        throw new Error(message);
      }
      window.location.reload();
    } catch (err) {
      setStatus(status, err.message, "error");
      submit.disabled = false;
    }
  });
}

// Copy-to-clipboard buttons.
document.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-copy]");
  if (!button) return;
  copy(button, button.dataset.copy);
});

// Delete buttons: send a direct DELETE to the data document for the user's own link.
document.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-delete]");
  if (!button) return;
  const code = button.dataset.delete;
  if (!code) return;
  if (!confirm("Delete this short link?")) return;
  button.disabled = true;
  try {
    const res = await fetch(`/data/links.html#l-${encodeURIComponent(code)}`, {
      method: "DELETE",
      credentials: "same-origin",
      headers: { "Accept": "text/html" },
    });
    if (!res.ok) {
      const text = await res.text();
      const doc = new DOMParser().parseFromString(text, "text/html");
      const message = doc.querySelector('[itemprop="message"]')?.textContent || `Request failed (${res.status})`;
      throw new Error(message);
    }
    const li = document.getElementById(`l-${CSS.escape(code)}`);
    if (li) {
      li.remove();
      const list = document.querySelector(".links");
      if (list && list.children.length === 0) {
        const container = document.getElementById("links-container");
        if (container) container.innerHTML = '<p class="empty">No links yet. Shorten your first URL above.</p>';
      }
    }
  } catch (err) {
    alert(err.message);
    button.disabled = false;
  }
});
