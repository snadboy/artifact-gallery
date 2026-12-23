// Every page on the site saves its theme under the same key, so a choice made here carries into each artifact.
{
  const root = document.documentElement;
  const hostTheme = root.dataset.theme; // set by a page that embeds this one, if any
  let choice = "system";
  try { choice = localStorage.getItem("theme") || "system"; } catch { /* storage may be blocked */ }

  const apply = () => {
    const theme = choice === "system" ? hostTheme : choice;
    if (theme) root.dataset.theme = theme;
    else delete root.dataset.theme;
  };
  apply();

  addEventListener("DOMContentLoaded", () => {
    for (const radio of document.querySelectorAll("[name=theme]")) {
      radio.checked = radio.value === choice;
      radio.addEventListener("change", () => {
        choice = radio.value;
        try { localStorage.setItem("theme", choice); } catch { /* storage may be blocked */ }
        apply();
      });
    }
  });
}
