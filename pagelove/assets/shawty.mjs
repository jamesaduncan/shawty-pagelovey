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

// Intercept the shorten form and POST a LongURL microdata item to the composed
// index page. The platform routes the write through the stamped #links list to
// /data/links.html and fills in owner, created and (when omitted) a unique code.
const form = document.getElementById("shorten-form");
if (form) {
  const status = document.getElementById("form-status");
  const submit = document.getElementById("submit-button");
  const result = document.getElementById("latest-result");
  const template = document.getElementById("link-template");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    submit.disabled = true;
    setStatus(status, "Shortening…");
    if (result) result.hidden = true;

    const url = form.url.value.trim();
    const requestedCode = form.code.value.trim();
    const body = createLongURLItem(url, requestedCode).outerHTML;

    try {
      const res = await fetch("/", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "text/html",
          "Range": "selector=#links; placement=prepend",
          "Accept": "text/html",
        },
        body,
      });
      const responseText = await res.text();
      if (!res.ok) {
        const doc = new DOMParser().parseFromString(responseText, "text/html");
        const message = doc.querySelector('[itemprop="message"]')?.textContent || `Request failed (${res.status})`;
        throw new Error(message);
      }

      // Parse the returned item and insert it into the list without reloading.
      const responseDoc = new DOMParser().parseFromString(responseText, "text/html");
      const newItem = responseDoc.querySelector("li[itemtype~='urn:LongURL']");
      if (!newItem) {
        window.location.reload();
        return;
      }

      const container = document.getElementById("links-container");
      let list = container?.querySelector("ul.links");
      if (!container || !list || !template) {
        window.location.reload();
        return;
      }

      // Replace the empty-state message with the list if needed.
      const empty = container.querySelector(".empty");
      if (empty) {
        const ul = document.createElement("ul");
        ul.className = "links";
        container.replaceChildren(ul);
        list = ul;
      }

      const imported = document.adoptNode(newItem);
      list.prepend(imported);
      renderLink(imported, template);

      const code = imported.querySelector("meta[itemprop='code']")?.getAttribute("content") || requestedCode;
      const shortUrl = `${location.origin}/s/${encodeURIComponent(code)}`;

      if (result) {
        result.hidden = false;
        result.innerHTML = `<p class="status success">Short link ready: <a href="${shortUrl}" target="_blank" rel="noreferrer">${shortUrl}</a></p>`;
      }

      setStatus(status, "Shortened!", "success");
      form.reset();
      form.url.focus();
    } catch (err) {
      setStatus(status, err.message, "error");
    } finally {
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
