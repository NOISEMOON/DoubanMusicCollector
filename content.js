console.log("sne - ", 'content script starts');

// ====== Utilities ======

let getCurrentPage = () => {
    let match = window.location.href.match(/([\w]+)\.com/);
    let site = match && match[1];
    let page;

    switch (site) {
        case 'douban':
            let nBasic = document.getElementsByClassName('basic').length;
            if (nBasic == 2) page = 'douban-1';
            else if (nBasic > 2) page = 'douban-2';
            else page = 'douban-3';
            break;
        case 'bandcamp':
        case 'discogs':
        case 'soundcloud':
        case '163':
        case 'spotify':
        case 'apple':
        case 'rateyourmusic':
            page = site;
            break;
    }
    console.log(page)
    return page
}

const localStorageId = 'DoubanListingMetadata'
const browserStorage = browser.storage && browser.storage.local ? browser.storage.local : null;
const doubanCollectTokenParam = 'douban-music-collector';
const collectQueueStorageKey = `${doubanCollectTokenParam}:queue`;

let createCollectToken = () => {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

let buildDoubanCollectUrl = (token) => {
    return `https://music.douban.com/new_subject?${doubanCollectTokenParam}=${encodeURIComponent(token)}`;
}

let getDoubanCollectToken = () => {
    let search = window.location.search || '';
    let searchMatch = search.match(new RegExp(`${doubanCollectTokenParam}=([^&]+)`));
    if (searchMatch) return decodeURIComponent(searchMatch[1]);

    let hash = window.location.hash || '';
    let match = hash.match(new RegExp(`${doubanCollectTokenParam}=([^&]+)`));
    return match ? decodeURIComponent(match[1]) : null;
}

let getCollectStorageKey = (token) => {
    return `${doubanCollectTokenParam}:${token}`;
}

let isDoubanNewSubjectPage = () => {
    return window.location.hostname === 'music.douban.com' && window.location.pathname === '/new_subject';
}

let waitForElement = async (selector, attempts = 40, intervalMs = 250) => {
    for (let i = 0; i < attempts; i++) {
        let element = document.querySelector(selector);
        if (element) return element;
        await new Promise(resolve => setTimeout(resolve, intervalMs));
    }
    return null;
}

let storeCollectMeta = async (token, meta) => {
    if (!browserStorage) return false;

    let storedQueue = await browserStorage.get(collectQueueStorageKey);
    let queue = Array.isArray(storedQueue[collectQueueStorageKey]) ? storedQueue[collectQueueStorageKey] : [];
    queue.push(token);

    await browserStorage.set({
        [getCollectStorageKey(token)]: meta,
        [collectQueueStorageKey]: queue
    });
    return true;
}

let consumeCollectMeta = async (token) => {
    if (!browserStorage) return null;

    let storageKey = getCollectStorageKey(token);
    let stored = await browserStorage.get([storageKey, collectQueueStorageKey]);
    let meta = stored[storageKey] || null;

    if (meta) {
        let queue = Array.isArray(stored[collectQueueStorageKey]) ? stored[collectQueueStorageKey] : [];
        await browserStorage.set({
            [collectQueueStorageKey]: queue.filter(queuedToken => queuedToken !== token)
        });
        await browserStorage.remove(storageKey);
    }

    return meta;
}

let consumeNextCollectMeta = async () => {
    if (!browserStorage) return null;

    let stored = await browserStorage.get(collectQueueStorageKey);
    let queue = Array.isArray(stored[collectQueueStorageKey]) ? stored[collectQueueStorageKey] : [];
    let nextToken = queue[0];

    if (!nextToken) return null;
    return consumeCollectMeta(nextToken);
}

// ====== Douban ====== 

let fillDropdown = (dropdown, value, valueIndexMap) => {
    let i = valueIndexMap[value];
    console.log(i);
    if (i || i == 0) dropdown.getElementsByClassName('options')[0].getElementsByClassName('sub')[i].click();
}

let setFieldValue = (element, value) => {
    if (!element) return;

    element.value = value == null ? '' : value;
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
}

// douban listing page 1
let fillDouban1 = (meta, click = false) => {
    console.log('sne,fillDouban1');
    console.log('sne,fillDouban1,meta', meta);

    setFieldValue(document.getElementById('p_title'), meta['album']); // album
    let button = document.getElementsByClassName('btn-link')[0];
    if (click) button.click();  //TODO: 保留，为了看log暂时注释
}

// douban listing page 2
let fillDouban2 = (meta, click = false) => {
    setFieldValue(document.getElementsByClassName('item basic')[0].getElementsByClassName('input_basic modified')[0], meta['album']);
    setFieldValue(document.getElementsByClassName('item basic')[1].getElementsByClassName('datepicker input_basic hasDatepicker')[0], meta['date']);
    setFieldValue(document.getElementsByClassName('item basic')[2].getElementsByClassName('input_basic')[0], meta['label']);
    setFieldValue(document.getElementsByClassName('item basic')[3].getElementsByClassName('input_basic')[0], meta['numberOfDiscs']);
    setFieldValue(document.getElementsByClassName('item basic')[4].getElementsByClassName('input_basic')[0], meta['isrc']);
    setFieldValue(document.getElementsByClassName('item list')[0].getElementsByClassName('input_basic')[0], meta['albumAltName']);

    if (meta['artists']) {  //TODO: more than 3 artists
        for (let i = 0; i < Math.min(3, meta['artists'].length); i++) {
            setFieldValue(document.getElementsByClassName('item list musicians')[0].getElementsByClassName('input_basic')[i], meta['artists'][i]);
        }
    }
    // items= // TODO
    fillDropdown(document.getElementsByClassName('dropdown')[0], // genre
        meta['genre'],
        {
            'Blues': 0,
            'Classical': 1,
            'EasyListening': 2,
            'Electronic': 3,
            'Folk': 4,
            'FunkSoulRnB': 5,
            'Jazz': 6,
            'Latin': 7,
            'Pop': 8,
            'Rap': 9,
            'Reggae': 10,
            'Rock': 11,
            'Soundtrack': 12,
            'World': 13
        });
    fillDropdown(document.getElementsByClassName('dropdown')[1], // releaseType
        meta['releaseType'],
        {
            'Album': 0,
            'Compilation': 1,
            'EP': 2,
            'Single': 3,
            'Bootleg': 4,
            'Video': 5
        });
    fillDropdown(document.getElementsByClassName('dropdown')[2], // media
        meta['media'],
        {
            'CD': 0,
            'Digital': 1,
            'Cassette': 2,
            'Vinyl': 3
        });
    setFieldValue(document.getElementsByClassName('item text section')[0].getElementsByClassName('textarea_basic')[0], meta['tracks']);
    setFieldValue(document.getElementsByClassName('item text section')[1].getElementsByClassName('textarea_basic')[0], meta['description']);
    setFieldValue(document.getElementsByClassName('item text section')[2].getElementsByClassName('textarea_basic')[0], meta['reference']);

    if (click) document.getElementsByClassName('submit')[0].click();
}

// douban listing page 3
let fillDouban3 = (meta, click = false) => { // TODO: auto-select image
    return null;

}



// ====== Bancamp/discogs/soundcloud/apple/163 ======

// 点击collect按钮
let createButton = (currentPage) => {
    var button = document.createElement("Button");
    button.textContent = "Collect";
    button.style = "top:0;left:0;position:absolute;z-index:9999";
    button.onclick = async function () {
        try {
            let meta = collectMeta(currentPage);
            let token = createCollectToken();
            await browser.runtime.sendMessage({ page: currentPage, meta: JSON.stringify(meta) });
            await storeCollectMeta(token, meta);
            window.open(buildDoubanCollectUrl(token));
        } catch (error) {
            console.error('Collect failed.');
            alert(currentPage === 'spotify' && error.message.startsWith('Spotify:')
                ? error.message.slice(8).trim()
                : '采集失败，请检查页面和插件后重试。');
        }
    };
    document.body.appendChild(button);
}

let hydrateDoubanCollectPage = async (currentPage) => {
    if (!isDoubanNewSubjectPage()) return;

    let token = getDoubanCollectToken();
    let meta = token ? await consumeCollectMeta(token) : await consumeNextCollectMeta();
    if (!meta) return;

    let titleInput = await waitForElement('#p_title');
    if (!titleInput) return;

    fillDouban1(meta, true);
    localStorage.setItem(localStorageId, JSON.stringify(meta));

    if (window.history && window.history.replaceState) {
        window.history.replaceState(null, document.title, window.location.pathname);
    }
}

let formatDate = (dateStr) => {
    // supported format: yyyy年mm月dd日; yyyy/mm/dd; mm/dd/yyyy; month/dd/yyyy; dd/month/yyyy; yyyy; month/yyyy; mm/yyyy； 
    try {
        let spl = dateStr.split(/ ?[, 年月日] ?/).filter(n => n);
        const monthNameMap = { "jan": "01", "feb": "02", "mar": "03", "apr": "04", "may": "05", "jun": "06", "jul": "07", "aug": "08", "sep": "09", "oct": "10", "nov": "11", "dec": "12", "january": "01", "february": "02", "march": "03", "april": "04", "may": "05", "june": "06", "july": "07", "august": "08", "september": "09", "october": "10", "november": "11", "december": "12" }
        let month = "01", day = "01", year = 'null';
        if (spl.length == 1) {
            year = dateStr;
        } else if (spl.length == 2) {
            month = spl[0];
            year = spl[1];
        } else if (spl.length >= 3) {
            if (spl[0].match(/\d\d\d\d/)) {
                year = spl[0], month = spl[1], day = spl[2];
            } else {
                year = spl[2];
                month = spl[0];
                day = spl[1]
                if (monthNameMap[String(day).toLowerCase()]) {
                    month = spl[1];
                    day = spl[0];
                }
            }
        } else { return null; }

        month = month.padStart(2, '0').toLowerCase();
        if (monthNameMap[month]) month = monthNameMap[month];
        day = day.padStart(2, '0')
        return `${year}-${month}-${day}`;
    } catch (err) {
        return null
    }
}

let collectMeta = (currentPage) => {
    switch (currentPage) {
        case "bandcamp":
            return collectBandcampMeta();
        case "discogs":
            return collectDiscogsMeta();
        case "soundcloud":
            return collectSoundcloudMeta();
        case "163":
            return collectCloudMusicMeta();
        case "apple":
            return collectAppleMeta();
        case "spotify":
            return collectSpotifyMeta();
        case "rateyourmusic":
            return collectRateYourMusicMeta();
        default:
            return null
    }
}

let mapRateYourMusicGenre = (genreText) => {
    if (!genreText) return '';

    let genre = genreText.toLowerCase();
    let genreKeywordMap = [
        ['Rap', ['hip hop', 'hip-hop', 'rap', 'trap', 'drill', 'grime']],
        ['Electronic', ['electronic', 'house', 'techno', 'ambient', 'idm', 'trance', 'dance', 'synth', 'industrial']],
        ['Rock', ['rock', 'metal', 'punk', 'shoegaze', 'grunge', 'emo', 'hardcore']],
        ['FunkSoulRnB', ['r&b', 'rhythm and blues', 'soul', 'funk', 'disco']],
        ['Pop', ['pop']],
        ['Jazz', ['jazz']],
        ['Classical', ['classical', 'orchestral', 'opera', 'chamber']],
        ['Folk', ['folk', 'country', 'bluegrass', 'singer-songwriter', 'americana']],
        ['Latin', ['latin', 'salsa', 'reggaeton', 'bossa nova']],
        ['Reggae', ['reggae', 'dub', 'ska', 'dancehall']],
        ['Blues', ['blues']],
        ['World', ['world', 'afrobeat', 'flamenco', 'fado']],
        ['Soundtrack', ['soundtrack', 'score']],
        ['EasyListening', ['easy listening', 'lounge', 'new age']]
    ];

    for (let [mappedGenre, keywords] of genreKeywordMap) {
        if (keywords.some(keyword => genre.includes(keyword))) return mappedGenre;
    }

    return '';
}

let normalizeRateYourMusicText = (text) => {
    return (text || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}

let normalizeRateYourMusicArtistName = (text) => {
    let normalizedText = normalizeRateYourMusicText(text);
    if (!normalizedText) return '';

    return normalizedText
        .replace(/\s+\[[^\]]+\]\s*$/g, '')
        .trim();
}

let getRateYourMusicInfoMap = () => {
    let infoMap = {};
    let rows = Array.from(document.querySelectorAll('table tr'));

    for (let row of rows) {
        let cells = Array.from(row.children || []);
        if (cells.length < 2) continue;

        let key = normalizeRateYourMusicText(cells[0].textContent);
        let value = normalizeRateYourMusicText(cells[1].textContent);

        if (key && value && !infoMap[key]) infoMap[key] = value;
    }

    return infoMap;
}

let getRateYourMusicAlbumTitle = (infoMap) => {
    let titleCandidates = [
        (document.querySelector('meta[property="og:title"]') || {}).content,
        document.title,
        (document.querySelector('h1') || {}).textContent
    ];

    for (let title of titleCandidates) {
        let normalizedTitle = normalizeRateYourMusicText(title);
        if (!normalizedTitle) continue;

        normalizedTitle = normalizedTitle
            .replace(/\s+\[Album\d+\].*$/, '')
            .replace(/\s+\((?:Album|EP|Single|Compilation)[^)]*\).*$/i, '')
            .replace(/\s+by\s+.+$/i, '')
            .replace(/\s*:\s+Reviews?.*$/i, '')
            .trim();

        if (normalizedTitle && normalizedTitle !== infoMap['Artist']) return normalizedTitle;
    }

    return '';
}

let parseRateYourMusicTracks = (trackSectionText) => {
    if (!trackSectionText) return '';

    let trackLines = [];
    let lines = trackSectionText.split('\n').map(line => line.trim()).filter(line => line);

    for (let line of lines) {
        if (/^Track listing$/i.test(line) || /^Show track credits$/i.test(line) || /^Total length:/i.test(line)) continue;
        if (/^Image:/i.test(line) || /^\d+(?:\.\d+)?k?$/i.test(line)) continue;

        let match = line.match(/^([A-Z]?\d+(?:\.\d+)?)\s+(.+?)\s*(?:lyrics)?\s+(\d{1,2}:\d{2})(?:\s*)$/);
        if (match) trackLines.push(`${match[1]} ${match[2].trim()}`);
    }

    return trackLines.join('\n');
}

let parseRateYourMusicTrackLine = (text) => {
    let normalizedText = normalizeRateYourMusicText(text);
    if (!normalizedText || /^Track listing$/i.test(normalizedText) || /^Show track credits$/i.test(normalizedText) || /^Total length:/i.test(normalizedText)) return null;

    let match = normalizedText.match(/^([A-Z]?\d+(?:\.\d+)?)\s+(.+)$/i);
    if (!match) return null;

    let title = match[2]
        .replace(/\s+\[?lyrics\]?/ig, '')
        .replace(/\s+\d{1,2}:\d{2}.*$/i, '')
        .replace(/\s+/g, ' ')
        .trim();

    if (!title) return null;
    return `${match[1]} ${title}`;
}

let normalizeRateYourMusicTrackLines = (trackLines) => {
    let bestTrackTitleByNumber = {};

    for (let line of trackLines) {
        let match = line.match(/^([A-Z]?\d+(?:\.\d+)?)\s+(.+)$/);
        if (!match) continue;

        let trackNumber = match[1];
        let trackTitle = match[2].trim();
        let existingTitle = bestTrackTitleByNumber[trackNumber];

        if (!existingTitle || trackTitle.length < existingTitle.length) {
            bestTrackTitleByNumber[trackNumber] = trackTitle;
        }
    }

    return Object.entries(bestTrackTitleByNumber)
        .sort((a, b) => Number(a[0]) - Number(b[0]))
        .map(([trackNumber, trackTitle]) => `${trackNumber} ${trackTitle}`)
        .join('\n');
}

let getRateYourMusicTracksFromDom = () => {
    let trackHeading = Array.from(document.querySelectorAll('h1, h2, h3, h4, h5'))
        .find((element) => normalizeRateYourMusicText(element.textContent) === 'Track listing');

    let trackLines = [];
    if (trackHeading) {
        let walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT, null);
        let foundHeading = false;
        let currentNode = walker.currentNode;

        while (currentNode) {
            if (currentNode === trackHeading) {
                foundHeading = true;
            } else if (foundHeading) {
                if (/^H[1-6]$/.test(currentNode.tagName)) break;

                let parsedTrack = parseRateYourMusicTrackLine(currentNode.textContent);
                if (parsedTrack) trackLines.push(parsedTrack);
            }
            currentNode = walker.nextNode();
        }
    }

    if (!trackLines.length) {
        let fallbackNodes = Array.from(document.querySelectorAll('li, tr, div, p, span, a'));
        for (let node of fallbackNodes) {
            let parsedTrack = parseRateYourMusicTrackLine(node.textContent);
            if (parsedTrack) trackLines.push(parsedTrack);
        }
    }

    return normalizeRateYourMusicTrackLines(Array.from(new Set(trackLines)));
}

let getRateYourMusicImageUrl = () => {
    let imageCandidates = [
        (document.querySelector('meta[property="og:image"]') || {}).content,
        (document.querySelector('img[alt*="Cover art"]') || {}).src,
        (document.querySelector('img') || {}).src
    ];

    return imageCandidates.find((candidate) => typeof candidate === 'string' && /^https?:\/\//.test(candidate)) || null;
}

let parseRateYourMusicIssueDetails = (text) => {
    let defaultIssue = { media: 'Digital', label: 'Self-Released', barcode: null };
    if (!text) return defaultIssue;

    let sectionMatch = text.match(/(?:^|\n)Issues\s*\n([\s\S]*?)(?:\nCredits\b|\nCatalog\b|\nRate\/Catalog\b|\nLists\b|\nContributions\b|$)/i);
    if (!sectionMatch) return defaultIssue;

    let lines = sectionMatch[1]
        .split('\n')
        .map(line => line.replace(/\s+/g, ' ').trim())
        .filter(line => line);

    let detailLine = '';
    for (let line of lines) {
        if (/^Release view\b/i.test(line) || /^\d+\s+Issues?$/i.test(line)) continue;
        if (/^\d{4}\s+/.test(line)) {
            detailLine = line.replace(/\s+Image:.*$/, '').trim();
            break;
        }
    }

    if (!detailLine) return defaultIssue;

    let mediaCandidates = [
        'Lossless Digital',
        'Digital File',
        'Vinyl LP',
        'Enhanced CD',
        'Streaming',
        'Cassette',
        'CD',
        'Vinyl'
    ];

    let matchedMedia = mediaCandidates.find(candidate => detailLine.includes(candidate)) || '';
    let normalizedMedia = 'Digital';
    if (matchedMedia.includes('Vinyl')) normalizedMedia = 'Vinyl';
    else if (matchedMedia.includes('Cassette')) normalizedMedia = 'Cassette';
    else if (matchedMedia.includes('CD')) normalizedMedia = 'CD';

    let afterYear = detailLine.replace(/^\d{4}\s+/, '');
    let remainder = afterYear;
    if (matchedMedia) {
        let mediaIndex = afterYear.indexOf(matchedMedia);
        remainder = mediaIndex >= 0 ? afterYear.slice(mediaIndex + matchedMedia.length).trim() : afterYear;
    }

    let label = remainder;
    let barcode = null;
    if (remainder.includes('/')) {
        let parts = remainder.split('/');
        label = parts[0].trim();
        barcode = parts.slice(1).join('/').trim() || null;
    }

    if (!label) label = 'Self-Released';

    return {
        media: normalizedMedia,
        label,
        barcode
    };
}

let collectRateYourMusicMeta = () => {
    let pageText = document.body.innerText.replace(/\u00a0/g, ' ');
    let infoMap = getRateYourMusicInfoMap();
    let issueDetails = parseRateYourMusicIssueDetails(pageText);
    let rawGenreMatch = pageText.match(/(?:^|\n)Genres\s+([^\n]+)/i);
    let rawGenre = normalizeRateYourMusicText(infoMap['Genres'] || (rawGenreMatch ? rawGenreMatch[1] : ''));
    let releaseTypeText = normalizeRateYourMusicText(infoMap['Type'] || ((pageText.match(/(?:^|\n)Type\s+([^\n]+)/i) || [])[1] || ''));
    let trackSectionMatch = pageText.match(/(?:^|\n)Track listing\s*\n([\s\S]*?)(?:\nIssues\b|\nRate\/Catalog\b|\nCredits\b|\nCatalog\b|\nLists\b|\nContributions\b|$)/i);
    let descriptionParts = [];
    let albumTitle = getRateYourMusicAlbumTitle(infoMap);

    if (rawGenre) descriptionParts.push(`Genres: ${rawGenre}`);

    let releaseTypeMap = {
        'Album': 'Album',
        'Single': 'Single',
        'EP': 'EP',
        'Compilation': 'Compilation'
    };

    let tracks = getRateYourMusicTracksFromDom() || parseRateYourMusicTracks(trackSectionMatch ? trackSectionMatch[1] : '');

    return {
        'url': document.URL,
        'album': albumTitle,
        'barcode': issueDetails.barcode,
        'albumAltName': null,
        'artists': [normalizeRateYourMusicArtistName(infoMap['Artist'] || ((pageText.match(/(?:^|\n)Artist\s+([^\n]+)/i) || [])[1] || ((pageText.match(/(?:^|\n)By\s+([^\n]+)/i) || [])[1] || '')))].filter(Boolean),
        'genre': mapRateYourMusicGenre(rawGenre),
        'releaseType': releaseTypeMap[releaseTypeText] || 'Album',
        'media': issueDetails.media,
        'date': formatDate(normalizeRateYourMusicText(infoMap['Released'] || ((pageText.match(/(?:^|\n)Released\s+([^\n]+)/i) || [])[1] || ''))),
        'label': issueDetails.label,
        'numberOfDiscs': "1",
        'isrc': "",
        'tracks': tracks,
        'description': descriptionParts.join('\n'),
        'imgUrl': getRateYourMusicImageUrl(),
        'reference': document.URL
    };
}

let isSpotifyAlbumResponse = (jsonData) => {
    return jsonData
        && typeof jsonData === 'object'
        && Array.isArray(jsonData.artists)
        && jsonData.tracks
        && Array.isArray(jsonData.tracks.items)
        && typeof jsonData.name === 'string'
        && typeof jsonData.album_type === 'string';
}

let getSpotifyAlbumResponse = () => {
    let input = Array.from(document.querySelectorAll('input')).find(element =>
        Array.from(element.labels || []).some(label => /^id\b/i.test(label.textContent.trim()))
    );
    let requestedId = input ? input.value.trim() : '';
    let codeBlocks = Array.from(document.querySelectorAll('pre'));
    for (let block of codeBlocks) {
        let copy = block.cloneNode(true);
        copy.querySelectorAll('[data-encore-id="visuallyHidden"]').forEach(element => element.remove());
        let jsonData;
        try {
            jsonData = JSON.parse(copy.textContent);
        } catch (err) { }
        if (!isSpotifyAlbumResponse(jsonData)) continue;
        if (requestedId && jsonData.id !== requestedId) continue;
        return jsonData;
    }
    throw new Error('Spotify: 未找到与输入 ID 匹配的专辑响应。请先点击 Send request，等待请求成功后再采集。');
}

let normalizeSpotifyLabelCandidate = (text) => {
    if (!text) return '';

    return text
        .replace(/\s+/g, ' ')
        .replace(/^[,;:.\- ]+|[,;:.\- ]+$/g, '')
        .replace(/^["'([{]+|["'\])}]+$/g, '')
        .replace(/\bAll rights reserved\b.*$/i, '')
        .trim();
}

let getSpotifyLabelCandidatesFromCopyright = (text) => {
    if (!text) return [];

    let baseText = text
        .replace(/\s+/g, ' ')
        .replace(/^(?:[©℗]\s*)?(?:\d{4}(?:-\d{4})?\s+)?/u, '')
        .trim();

    if (!baseText) return [];

    let candidates = [];
    let pushCandidate = (candidate) => {
        let normalizedCandidate = normalizeSpotifyLabelCandidate(candidate);
        if (normalizedCandidate) candidates.push(normalizedCandidate);
    };

    if (/\bself[- ]released\b/i.test(baseText)) pushCandidate('Self-Released');

    let matchVia = baseText.match(/\bvia\s+([^,;]+)/i);
    if (matchVia) pushCandidate(matchVia[1]);

    let matchExclusiveLicense = baseText.match(/(.+?)(?:,|;)?\s+under exclusive license to\s+([^,;]+)/i);
    if (matchExclusiveLicense) {
        pushCandidate(matchExclusiveLicense[1]);
        pushCandidate(matchExclusiveLicense[2]);
    }

    let matchLicensedTo = baseText.match(/(.+?)(?:,|;)?\s+(?:exclusively\s+)?licensed to\s+([^,;]+)/i);
    if (matchLicensedTo) {
        pushCandidate(matchLicensedTo[1]);
        pushCandidate(matchLicensedTo[2]);
    }

    let matchDistributedBy = baseText.match(/(.+?)(?:,|;)?\s+(?:marketed and |manufactured and )?distributed by\s+([^,;]+)/i);
    if (matchDistributedBy) {
        pushCandidate(matchDistributedBy[1]);
        pushCandidate(matchDistributedBy[2]);
    }

    let matchCourtesyOf = baseText.match(/(.+?)(?:,|;)?\s+courtesy of\s+([^,;]+)/i);
    if (matchCourtesyOf) {
        pushCandidate(matchCourtesyOf[1]);
        pushCandidate(matchCourtesyOf[2]);
    }

    let matchDivisionOf = baseText.match(/(.+?)(?:,|;)?\s+a division of\s+([^,;]+)/i);
    if (matchDivisionOf) {
        pushCandidate(matchDivisionOf[1]);
        pushCandidate(matchDivisionOf[2]);
    }

    pushCandidate(baseText);

    return Array.from(new Set(candidates));
}

let isSpotifyArtistLikeLabel = (candidate, artists = []) => {
    if (!candidate || !artists.length) return false;

    let normalizeName = (value) => value.toLowerCase().replace(/[^a-z0-9]+/g, '');
    let normalizedCandidate = normalizeName(candidate);
    if (!normalizedCandidate) return false;

    return artists.some(artist => normalizeName(artist.name || artist) === normalizedCandidate);
}

let parseSpotifyCopyrightHolder = (text, artists = []) => {
    let candidates = getSpotifyLabelCandidatesFromCopyright(text);
    for (let candidate of candidates) {
        if (!isSpotifyArtistLikeLabel(candidate, artists)) return candidate;
    }
    return candidates[0] || '';
}

let getSpotifyLabel = (jsonData) => {
    if (jsonData.label && jsonData.label.trim()) return jsonData.label.trim();

    if (!Array.isArray(jsonData.copyrights)) return '';

    let preferredTypes = ['P', 'C'];
    for (let type of preferredTypes) {
        let copyrightItem = jsonData.copyrights.find(item => item && item.type === type && item.text);
        if (copyrightItem) return parseSpotifyCopyrightHolder(copyrightItem.text, jsonData.artists);
    }

    let fallbackItem = jsonData.copyrights.find(item => item && item.text);
    return fallbackItem ? parseSpotifyCopyrightHolder(fallbackItem.text, jsonData.artists) : '';
}

let collectSpotifyMeta = () => {
    let jsonData = getSpotifyAlbumResponse();
    let tracks = jsonData.tracks.items.map(item => `${item.track_number} ${item.name}`).join('\n');
    let albumType = jsonData.album_type;
    
    // Spotify 只有 "album", "single", "compilation"
    let releaseType = 'Album';
    if (albumType === 'single') {
        releaseType = 'Single';
    } else if (albumType === 'compilation') {
        releaseType = 'Compilation';
    }

    // Single, EP, Album
    let spotifyUrl = jsonData.external_urls && jsonData.external_urls.spotify || '';
    let out = {
        'url': spotifyUrl,
        'album': jsonData.name,
        'barcode': null,
        'albumAltName': null,
        'artists': jsonData.artists.map(artist => artist.name),
        'genre': '',
        'releaseType': releaseType,
        'media': 'Digital',
        'date': jsonData.release_date,
        'label': getSpotifyLabel(jsonData),
        'numberOfDiscs': "1",
        'tracks': tracks,
        'isrc': "",
        'description': "",
        'imgUrl': Array.isArray(jsonData.images) && jsonData.images[0] ? jsonData.images[0].url : '',
        'reference': spotifyUrl
    }
    return out;
}

let collectBandcampMeta = () => {
    out = {
        'url': document.URL,
        'album': document.getElementById('name-section').children[0].textContent.trim(),
        'barcode': null,
        'albumAltName': null,
        'artists': [document.getElementById('name-section').children[1].getElementsByTagName('span')[0].textContent.trim()],
        'genre': 'Electronic',
        'releaseType': 'Album', // Not labeled on Bandcamp
        'media': 'Digital', // Not labeled on Bandcamp
        'date': document.getElementsByClassName("tralbumData tralbum-credits")[0].textContent.trim().split('\n')[0].replace('released ', ''),
        'label': "Self-Released", // Bandcamp doesn't have a generic way for label
        'numberOfDiscs': "1",
        'isrc': null,
        'tracks': Array.from(document.getElementById('track_table').children[0].getElementsByClassName("track_row_view")).map((ele) => {
            return ele.textContent.replaceAll(/[\n\t ]+/g, ' ').replace(/ *buy track */, '').replace(/ *lyrics */, '').replace(/ *video */, '').trim()
        }).join('\n').trim(),
        'description': document.URL,
        'imgUrl': document.getElementById('tralbumArt').children[0].href
    }
    out['date'] = formatDate(out['date']);
    try {
        out['description'] += "\n\n" + document.getElementsByClassName("tralbumData tralbum-about")[0].textContent.trim()
    } catch (err) { }
    return out;
}

let collectDiscogsMeta = () => {
    out = {}
    let keys = ['url', 'album', 'barcode', 'albumAltName', 'artists', 'genre', 'releaseType', 'media', 'date', 'label', 'numberOfDiscs', 'isrc', 'tracks', 'description', 'imgUrl']
    for (const key of keys) out[key] = null;

    out['url'] = document.URL;
    
    // First try to extract data from release_schema JSON-LD script
    try {
        let schemaScript = document.getElementById('release_schema');
        if (schemaScript) {
            let schemaData = JSON.parse(schemaScript.textContent);
            console.log('Found release_schema data:', schemaData);
            
            // Extract data from JSON-LD
            if (schemaData.name) {
                out['album'] = schemaData.name;
            }
            
            if (schemaData.releaseOf && schemaData.releaseOf.byArtist) {
                out['artists'] = schemaData.releaseOf.byArtist.map(artist => artist.name);
            }
            
            if (schemaData.genre && Array.isArray(schemaData.genre)) {
                out['genre'] = schemaData.genre[0]; // Use first genre
            }
            
            if (schemaData.datePublished) {
                out['date'] = schemaData.datePublished.toString();
            }
            
            if (schemaData.recordLabel && schemaData.recordLabel.length > 0) {
                out['label'] = schemaData.recordLabel[0].name;
            }
            
            if (schemaData.musicReleaseFormat) {
                out['media'] = schemaData.musicReleaseFormat;
            }
            
            if (schemaData.image) {
                out['imgUrl'] = schemaData.image;
            }
            
            if (schemaData["@id"]) {
                out['reference'] = schemaData["@id"];
            }
            // if (schemaData.catalogNumber) {
            //     out['barcode'] = schemaData.catalogNumber;
            // }
            
            // Extract additional information from offers if available
            if (schemaData.offers && schemaData.offers.itemOffered) {
                if (schemaData.offers.itemOffered.name && !out['album']) {
                    // Extract album name from offer if not already set
                    let offerName = schemaData.offers.itemOffered.name;
                    // Usually in format "Artist - Album", extract album part
                    let dashIndex = offerName.lastIndexOf(' - ');
                    if (dashIndex !== -1) {
                        out['album'] = offerName.substring(dashIndex + 3);
                    }
                }
            }
            
            // Try to extract description from JSON-LD if available
            // if (schemaData.description && !out['description']) {
            //     out['description'] = schemaData.description;
            // }
            
            console.log('Extracted from JSON-LD:', out);
        }
    } catch (err) {
        console.error('Error parsing release_schema JSON-LD:', err);
    }
    
    // Fallback: Extract album title and artist using DOM selectors if not found in JSON-LD
    if (!out['album'] || !out['artists']) {
        try {
            // Use MUI class names which are more stable than generated hash suffixes
            let titleElement = document.querySelector('h1.MuiTypography-headLineXL') || 
                              document.querySelector('h1[class*="title_"]');
            if (titleElement) {
                // Get album title (text after the artist link and dash)
                let titleText = titleElement.textContent.trim();
                let artistLink = titleElement.querySelector('a');
                if (artistLink) {
                    // Extract album name after artist name and dash
                    let artistName = artistLink.textContent.trim();
                    if (!out['artists']) out['artists'] = [artistName];
                    // Album title is usually after " – "
                    let albumStart = titleText.indexOf(' – ');
                    if (albumStart !== -1) {
                        if (!out['album']) out['album'] = titleText.substring(albumStart + 3).trim();
                    } else {
                        if (!out['album']) out['album'] = titleText.replace(artistName, '').trim();
                    }
                } else {
                    if (!out['album']) out['album'] = titleText;
                    if (!out['artists']) out['artists'] = ['Unknown Artist'];
                }
            }
        } catch (err) {
            console.error('Error extracting title/artist:', err);
        }
    }

    // Fallback: Extract info from the info table using DOM selectors if not found in JSON-LD
    try {
        // Look for info container and table within it, without relying on specific hash classes
        let infoContainer = document.querySelector('div[class*="info_"] table') ||
                           document.querySelector('table[class*="table_"]');
        if (infoContainer) {
            let infoTable = infoContainer.querySelector('tbody') || infoContainer;
            let rows = infoTable.getElementsByTagName('tr');
            for (let row of rows) {
                let header = row.querySelector('th h2') || row.querySelector('th');
                let data = row.querySelector('td');
                if (header && data) {
                    let key = header.textContent.replace(':', '').trim();
                    let value = data.textContent.trim();
                    
                    switch (key) {
                        case 'Label':
                            if (!out['label']) {
                                // Extract label name (before catalog number)
                                let labelLink = data.querySelector('a');
                                if (labelLink) {
                                    out['label'] = labelLink.textContent.trim();
                                } else {
                                    let parts = value.split(' – ');
                                    out['label'] = parts[0].trim();
                                }
                            }
                            break;
                        case 'Format':
                            if (!out['media']) {
                                // Extract format info
                                let formatLink = data.querySelector('a');
                                if (formatLink) {
                                    out['media'] = formatLink.textContent.trim();
                                } else {
                                    out['media'] = value.split(',')[0].trim();
                                }
                            }
                            break;
                        case 'Released':
                            if (!out['date']) {
                                let dateLink = data.querySelector('a time');
                                if (dateLink) {
                                    out['date'] = dateLink.getAttribute('datetime') || dateLink.textContent.trim();
                                } else {
                                    out['date'] = value;
                                }
                            }
                            break;
                        case 'Genre':
                            if (!out['genre']) {
                                let genreLink = data.querySelector('a');
                                if (genreLink) {
                                    out['genre'] = genreLink.textContent.trim();
                                } else {
                                    out['genre'] = value;
                                }
                            }
                            break;
                    }
                }
            }
        }
    } catch (err) {
        console.error('Error extracting info table:', err);
    }

    // Set defaults if not found
    if (!out['media']) out['media'] = 'Vinyl';
    if (!out['label']) out['label'] = 'Self-Released';
    if (out['date']) out['date'] = formatDate(out['date']);
    if (!out['releaseType']) out['releaseType'] = 'Album';
    if (!out['numberOfDiscs']) out['numberOfDiscs'] = "1";

    // Extract tracks using stable ID and data attributes (JSON-LD usually doesn't include tracklist)
    if (!out['tracks']) {
        try {
            // Use the stable ID selector first, fallback to other methods
            let tracklist = document.querySelector('#release-tracklist tbody') || 
                           document.querySelector('section[id*="tracklist"] tbody') ||
                           document.querySelector('table[class*="tracklist"] tbody');
            let trackText = "";
            if (tracklist) {
                let trackRows = tracklist.getElementsByTagName('tr');
                for (let row of trackRows) {
                    // Use data attributes which are more stable
                    let trackPosition = row.getAttribute('data-track-position');
                    if (trackPosition) {
                        // Find track title in nested spans or any element containing track title
                        let titleElement = row.querySelector('td:last-child span:last-child') ||
                                         row.querySelector('td[class*="trackTitle"] span:last-child') ||
                                         row.querySelector('td:last-child');
                        
                        if (titleElement) {
                            let trackTitle = titleElement.textContent.trim();
                            trackText += `${trackPosition} - ${trackTitle}\n`;
                        }
                    } else {
                        // Fallback to positional extraction
                        let posElement = row.querySelector('td:first-child') ||
                                       row.querySelector('td[class*="trackPos"]');
                        let titleElement = row.querySelector('td:last-child span:last-child') ||
                                         row.querySelector('td[class*="trackTitle"]');
                        
                        if (posElement && titleElement) {
                            let trackPos = posElement.textContent.trim();
                            let trackTitle = titleElement.textContent.trim();
                            trackText += `${trackPos} - ${trackTitle}\n`;
                        }
                    }
                }
            }
            out['tracks'] = trackText;
        } catch (err) {
            console.error('Error extracting tracks:', err);
            out['tracks'] = '';
        }
    }

    // Fallback: Extract image URL using DOM selectors if not found in JSON-LD
    if (!out['imgUrl']) {
        try {
            // Find element with data-images attribute using multiple selector strategies
            let imageGalleryElement = 
                // Try original selector first
                (document.getElementById('page_content') && 
                 document.getElementById('page_content').getElementsByClassName("image_gallery")[0]) ||
                // Try finding any element with data-images attribute
                document.querySelector('[data-images]') ||
                // Try finding image_gallery class anywhere in document
                document.getElementsByClassName("image_gallery")[0] ||
                // Try variations of class names
                document.querySelector('[class*="image_gallery"]') ||
                document.querySelector('[class*="imageGallery"]') ||
                document.querySelector('[class*="image-gallery"]');

            if (imageGalleryElement && imageGalleryElement.attributes['data-images']) {
                out['imgUrl'] = JSON.parse(imageGalleryElement.attributes['data-images'].nodeValue)[0]['full'];
            }
        } catch (err) {
            console.error('Error extracting image with DOM logic:', err);
        }
    }

    // Handle genre mapping
    const valueRenameMap = { 'Hip Hop': 'Rap' };
    if (out['genre'] && valueRenameMap[out['genre']]) {
        out['genre'] = valueRenameMap[out['genre']];
    }

    return out;
}

let collectSoundcloudMeta = () => { // TODO
    return null
}

let collectAppleMeta = () => { // TODO
    out = {}
    let keys = ['url', 'album', 'barcode', 'albumAltName', 'artists', 'genre', 'releaseType', 'media', 'date', 'label', 'numberOfDiscs', 'isrc', 'tracks', 'description', 'imgUrl']
    for (const key of keys) out[key] = null;

    out['url'] = document.URL;
    out['album'] = document.getElementsByClassName('headings')[0].children[0].textContent.trim();
    out['barcode'] = null;
    out['artists'] = [document.getElementsByClassName('headings')[0].children[1].textContent.trim()];
    let genre = document.getElementsByClassName('headings')[0].children[2].textContent.trim().split("·")[0].trim();
    const genreNameMap = { 'Dance': 'Electronic', 'Hip-Hop': 'Rap', 'HipHop': 'Rap', 'Alternative': 'Rock', "Hip-Hop/Rap": 'Rap' };
    if (genre && genreNameMap[genre]) out['genre'] = genreNameMap[genre];
    out['releaseType'] = 'Album'; // TODO
    out['media'] = 'Digital';
    // out['date']=document.getElementsByClassName("bottom-metadata")[0].getElementsByClassName('song-released-container')[0].textContent.replace("RELEASED",'').trim() // TODO:convert
    out['date'] = document.getElementsByClassName("footer-body")[0].getElementsByClassName('description')[0].textContent.trim() // TODO:convert
    out['date'] = formatDate(out['date']);
    try {
        out['label'] = document.getElementsByClassName("bottom-metadata")[0].getElementsByClassName('song-copyright')[0].textContent.replace(/℗ \d+ /, '');
    } catch (err) { }
    out['numberOfDiscs'] = "1";

    // tracks
    let tracksText = "";
    let songs = document.getElementsByClassName("songs-list")[0].getElementsByClassName('song-name');
    for (i = 0; i < songs.length; i++) {
        tracksText += `${i + 1}. ${songs[i].textContent.trim()}\n`;
    }
    out['tracks'] = tracksText

    out['description'] = out['url']
    try {
        out['description'] = '\n\n' + document.getElementsByClassName('product-page-header')[0].getElementsByClassName('truncated-content-container')[0].textContent.replace(/Editors’ Notes/, '').trim()
    } catch (err) { }

    try {
        let _arr = document.getElementsByClassName('product-info')[0].getElementsByTagName('source')[1].srcset.split(" ");
        out['imgUrl'] = _arr[_arr.length - 2];
    } catch (err) { }
    return out;
}

let collectCloudMusicMeta = () => {
    console.log("sne:startCollect163Meta")
    let keys = ['url', 'album', 'barcode', 'albumAltName', 'artists', 'genre', 'releaseType', 'media', 'date', 'label', 'numberOfDiscs', 'isrc', 'tracks', 'description', 'imgUrl']
    out = {}
    for (const key of keys) out[key] = null;

    out['url'] = document.URL;
    var doc = document.getElementById("g_iframe").contentWindow.document;
    out['album'] = doc.querySelector("h2.f-ff2").textContent;
    out['artists'] = [doc.querySelector("p:nth-child(2)").textContent.substr(3).trim()];
    out['date'] = doc.querySelector("p:nth-child(3)").textContent.substr(5);

    // 出版者
    if (doc.getElementsByClassName('intr')[2]) {
        out['label'] = doc.getElementsByClassName('intr')[2].textContent.substr(6).trim();
    } else {
        out['label'] = doc.querySelector("a.s-fc7").textContent; // default: 歌手
    }

    // tracks
    let tracks = doc.querySelector("table");
    let trackText = "";
    for (var i = 1, rows = tracks.rows.length; i < rows; i++) {
        let track = tracks.rows[i].cells[1];
        let trackPos = (i).toString();
        let trackTitle = ''
        let es = track.querySelector('a > b');
        if (es) trackTitle = es.attributes.title.textContent;
        trackText += `${trackPos} - ${trackTitle}\n`;
    }
    out['tracks'] = trackText;

    // description
    out['description'] = '';
    if (doc.getElementById('album-desc-more')) out['description'] = doc.getElementById('album-desc-more').innerText;
    else if (doc.getElementById('album-desc-dot')) out['description'] = doc.getElementById('album-desc-dot').innerText;

    // imgurl
    try {
        let imgURL = doc.querySelector("div.cover.u-cover.u-cover-alb > img").src; // substr去掉了尺寸缩减的param);
        // let _arr=doc.querySelector("div.cover.u-cover.u-cover-alb > img").src;
        let u = imgURL.substr(0, imgURL.length - 14);
        console.log('sne,imgurl4', u);
        out['imgUrl'] = u; // substr去掉了尺寸缩减的param;
    } catch (err) { }

    console.log("sne - out:", out);
    return out;
}


// ====== Testing ======

let _metaTest = {
    'album': 'album',
    'barcode': null, //"727361514624"
    'albumAltName': 'albumAltName',
    'artists': ['artist'],
    'genre': 'genre',
    'releaseType': 'releaseType',
    'media': 'media',
    'date': 'date',
    'label': 'label',
    'numOfDiscs': 'numOfDiscs',
    'isrc': 'isrc',
    'tracks': 'tracks',
    'description': 'description'
}

// console.log("Testing plugin");
// console.log(getCurrentPage());


// ====== Main ======

//let meta=_metaTest;
let currentPage = getCurrentPage();

// Default action: add buttons to bandcamp/discogs/soundcloud/apple pages
switch (currentPage) {
    case 'bandcamp':
    case 'discogs':
    case 'apple':
    case '163':
    case 'spotify':
    case 'rateyourmusic':
        // case 'soundcloud':
        createButton(currentPage);
    case 'douban-1':
    case 'douban-2':
    case 'douban-3':
        browser.runtime.sendMessage({ page: currentPage });
        break;
}

// listens to background script message
// only get message on douban-1 opened by the bandcamp button
browser.runtime.onMessage.addListener(message => {
    console.log("Message from the background script:");
    console.log(message);
    if (message.meta) {
        let metaBackground = JSON.parse(message.meta)
        console.log("sne,test,metaBackground", metaBackground);
        if (currentPage == 'douban-1') {
            fillDouban1(metaBackground, click = true);
            localStorage.setItem(localStorageId, JSON.stringify(metaBackground));
        }
    }

});

hydrateDoubanCollectPage(currentPage).catch((error) => {
    console.log('Failed to hydrate Douban collect page.', error);
});

// autofill douban-2 if meta is stored to localStorage
let metaStored = localStorage.getItem(localStorageId)
if (metaStored) {
    console.log("sne - metaStored2");
    metaStored = JSON.parse(metaStored);
    if (currentPage == 'douban-2') {
        fillDouban2(metaStored, click = false);
    }
    localStorage.removeItem(localStorageId);
}

console.log('content script ends');


// TODO
// https://www.discogs.com/Various-Sweet-House-Chicago/master/79323
// https://adaptedrecords.bandcamp.com/album/freedom
// https://music.apple.com/cn/album/%E6%90%96%E6%BB%BE86/1391495014 (date)
// get track duration on apple music
// https://www.discogs.com/Greekboy-Shaolin-Technics/release/11434711 (format)
// https://music.apple.com/us/album/the-palmwine-express/1491006159 (url)
// https://www.discogs.com/Various-Starship-The-De-Lite-Superstars/release/569725 (genre name map)
// https://www.discogs.com/Richard-Groove-Holmes-Soul-Power/release/2997598 (artist)
// [FIXED] bc track list sometimes has extra space (https://lbrecordings.bandcamp.com/album/l-b020-hyperromantic-isle-of-dead-ep)
// Master page on discogs grab label from the first release. 
// Recognize digital on discog from format like this https://www.discogs.com/DJ-Trax-Find-A-Way-EP/release/16466505 
// Recognize artist/duration on apple music like this https://music.apple.com/us/album/lo-fi-house-zip/1490994043
// Auto recognize EP in album title: https://how2make.bandcamp.com/album/vortex-ep
// Recognize label on bandcamp from side column (if label==artist then use self-released)
// Recognize "12''" on discogs https://www.discogs.com/Wax-Doctor-Cruise-Control-EP/release/90227 
// guess a release is EP/album by track count/track list numbering
// Multiple artists on bandcamp? 
// Add tags onto bandcamp description
