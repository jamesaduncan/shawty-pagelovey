const COPY_FEEDBACK_MS = 1500;
const copyTimers = new WeakMap();

function setStatus(el, message, type = "") {
  el.textContent = message;
  el.className = "status" + (type ? ` ${type}` : "");
}

function createLongURLItem(url, code) {
  const li = document.createElement("li");
  li.setAttribute("itemscope", "");
  li.setAttribute("itemtype", "urn:LongURL");

  const urlMeta = document.createElement("meta");
  urlMeta.setAttribute("itemprop", "url");
  urlMeta.setAttribute("content", url);
  li.appendChild(urlMeta);

  if (code) {
    const codeMeta = document.createElement("meta");
    codeMeta.setAttribute("itemprop", "code");
    codeMeta.setAttribute("content", code);
    li.appendChild(codeMeta);
  }

  return li;
}

async function copy(button, text) {
  try {
    await navigator.clipboard.writeText(text);
    button.classList.add("is-copied");
    const previous = copyTimers.get(button);
    if (previous) clearTimeout(previous);
    copyTimers.set(
      button,
      setTimeout(() => {
        button.classList.remove("is-copied");
        copyTimers.delete(button);
      }, COPY_FEEDBACK_MS)
    );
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
    const body = createLongURLItem(url, code).outerHTML;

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
        if (container) {
          const empty = document.createElement("p");
          empty.className = "empty";
          empty.textContent = "No links yet. Shorten your first URL above.";
          container.replaceChildren(empty);
        }
      }
    }
  } catch (err) {
    alert(err.message);
    button.disabled = false;
  }
});
