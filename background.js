// Return the sender's tab ID so a run cannot affect another portal tab.
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message.kind === "tabId") respond({ id: sender.tab && sender.tab.id });
});
