/* 兼容版补丁：老内核缺的少数 Web API。业务代码本身有 typeof 兜底，这里补齐是为了超时取消真的生效。 */
(function () {
  if (typeof window.AbortController === "function") return;
  function AC() { var self = this; this.signal = { aborted: false, onabort: null };
    this.abort = function () { if (self.signal.aborted) return; self.signal.aborted = true;
      try { if (self.signal.onabort) self.signal.onabort(); } catch (e) {} }; }
  window.AbortController = AC;
})();
