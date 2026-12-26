// Admin menu in the header: a plain disclosure. Closes on Escape, a click elsewhere, or when focus leaves it.
(function(){
  const box = document.getElementById("admin"), btn = document.getElementById("adminBtn");
  if(!box || !btn) return;
  const set = open => btn.setAttribute("aria-expanded", String(open));
  const isOpen = () => btn.getAttribute("aria-expanded") === "true";
  btn.addEventListener("click", () => set(!isOpen()));
  document.addEventListener("click", e => { if(!box.contains(e.target)) set(false); });
  box.addEventListener("keydown", e => { if(e.key === "Escape" && isOpen()){ set(false); btn.focus(); } });
  box.addEventListener("click", e => { if(e.target.closest(".admin-menu a, .admin-menu button")) set(false); });
  box.addEventListener("focusout", e => { if(e.relatedTarget && !box.contains(e.relatedTarget)) set(false); });
})();
