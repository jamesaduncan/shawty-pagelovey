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

function formatDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function renderLinks() {
  const container = document.getElementById("links-container");
  const template = document.getElementById("link-template");
  if (!container || !template) return;

  const list = container.querySelector("ul.links");
  if (!list || list.children.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "No links yet. Shorten your first URL above.";
    container.replaceChildren(empty);
    return;
  }

  for (const li of list.querySelectorAll("li[itemtype~='urn:LongURL']")) {
    renderLink(li, template);
  }
}

function renderLink(li, template) {
  const code = li.querySelector("meta[itemprop='code']")?.getAttribute("content") || "";
  const url = li.querySelector("meta[itemprop='url']")?.getAttribute("content") || "";
  const created = li.querySelector("meta[itemprop='created']")?.getAttribute("content") || "";

  li.className = "link";
  // The platform now assigns an id from the schema's @key property. Keep a
  // code fallback for any items created before the fix.
  if (!li.id) li.id = code;

  const clone = template.content.cloneNode(true);

  const shortLink = clone.querySelector(".link-main > a");
  shortLink.href = `/s/${encodeURIComponent(code)}`;
  shortLink.textContent = `/s/${code}`;

  const destLink = clone.querySelector(".link-destination > a");
  destLink.href = url;
  destLink.title = url;
  destLink.textContent = url.replace(/^https?:\/\//, "");

  clone.querySelector(".link-meta").textContent = created ? `Created ${formatDate(created)}` : "";

  const copyBtn = clone.querySelector("button[data-copy]");
  copyBtn.dataset.copy = `${location.origin}/s/${encodeURIComponent(code)}`;

  clone.querySelector("button[data-delete]").dataset.delete = li.id;

  li.append(...clone.children);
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

// Render the stamped microdata items into the list UI.
renderLinks();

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

// Delete buttons: send a selector-range DELETE to the composed index page.
// The platform assigns an id from the schema's @key property, so the stamped
// <li> can be selected directly by id. Because the items are stamped from
// /data/links.html, the platform routes the write to their origin document.
document.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-delete]");
  if (!button) return;
  const id = button.dataset.delete;
  if (!id) return;
  if (!confirm("Delete this short link?")) return;
  button.disabled = true;
  try {
    const res = await fetch("/", {
      method: "DELETE",
      credentials: "same-origin",
      headers: {
        "Range": `selector=#${CSS.escape(id)}`,
        "Accept": "text/html",
      },
    });
    if (!res.ok) {
      const text = await res.text();
      const doc = new DOMParser().parseFromString(text, "text/html");
      const message = doc.querySelector('[itemprop="message"]')?.textContent || `Request failed (${res.status})`;
      throw new Error(message);
    }
    const li = document.getElementById(id);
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
