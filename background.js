if (typeof globalThis.browser === "undefined" && typeof chrome !== "undefined") {
    globalThis.browser = chrome;
}

let unescapeHtml = (text) => {
    if (!text) return text;

    let textarea = globalThis.document && document.createElement ? document.createElement("textarea") : null;
    if (!textarea) {
        return text
            .replace(/&amp;/g, "&")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/&quot;/g, "\"")
            .replace(/&#39;/g, "'");
    }

    textarea.innerHTML = text;
    return textarea.value;
}

console.log("background console starts");
console.log(unescapeHtml("&amp;"));

let meta = null; // metadata

let getActiveTab = () => {
    return browser.tabs.query({ active: true, currentWindow: true });
}

let sanitizeFilenamePart = (text, fallback = "cover") => {
    let sanitized = String(text || "")
        .replace(/[\\/:*?"<>|]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();

    return sanitized || fallback;
}

let getImageExtension = (url) => {
    try {
        let pathname = new URL(url).pathname;
        let match = pathname.match(/\.([a-zA-Z0-9]+)$/);
        let extension = match ? match[1].toLowerCase() : "";
        if (["jpg", "jpeg", "png", "webp", "gif"].includes(extension)) return extension;
    } catch (err) { }

    return "jpg";
}

let buildCoverFilename = (meta) => {
    let artist = sanitizeFilenamePart((meta.artists || []).join(", "), "Unknown Artist");
    let album = sanitizeFilenamePart(meta.album, "Unknown Album");
    let extension = getImageExtension(meta.imgUrl);
    return `DoubanMusicCollector/${artist} - ${album}.${extension}`;
}

let startDownload = (options) => {
    try {
        let result = browser.downloads.download(options);
        if (result && typeof result.then === "function") return result;
    } catch (err) {
        return Promise.reject(err);
    }

    return new Promise((resolve, reject) => {
        browser.downloads.download(options, (downloadId) => {
            if (browser.runtime.lastError) {
                reject(new Error(browser.runtime.lastError.message));
            } else {
                resolve(downloadId);
            }
        });
    });
}

let dispatchMetaToTab = (tabId, metaJSON, attemptsLeft = 8) => {
    return browser.tabs.sendMessage(tabId, { 'meta': metaJSON }).catch((err) => {
        if (attemptsLeft <= 1) throw err;

        return new Promise((resolve, reject) => {
            setTimeout(() => {
                dispatchMetaToTab(tabId, metaJSON, attemptsLeft - 1).then(resolve).catch(reject);
            }, 250);
        });
    });
}

browser.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    console.log("received content message.");
    switch (msg.page) {
        case "bandcamp":
        case "discogs":
        case "apple":
        case "163":
        case "spotify":
        case "rateyourmusic":
            // case "soundcloud": // TODO
            console.log("Metadata received in background: " + msg.meta);
            if (msg.meta === undefined) {
                console.log("msg.meta undefined.");
                return;
            }
            meta = JSON.parse(msg.meta);
            if (meta['imgUrl']) {
                startDownload({
                    url: meta['imgUrl'],
                    filename: buildCoverFilename(meta),
                    conflictAction: "uniquify",
                    saveAs: false
                }).then((downloadId) => {
                    console.log('Image downloaded with ID: ' + downloadId);
                }).catch((err) => {
                    console.log("Image download failed: " + err.message);
                });
            }
            break;
        case "douban-1":
            if (meta) {
                console.log("Douban-1 message received and meta is stored in background.");
                let targetTabId = sender && sender.tab && sender.tab.id;
                let metaJSON = unescapeHtml(JSON.stringify(meta));

                dispatchMetaToTab(targetTabId, metaJSON).then(() => {
                    meta = null;
                }).catch((err) => {
                    console.log("Failed to deliver metadata to Douban tab: " + err);
                });
            }
            break;
    }
});

console.log("background console ends");
