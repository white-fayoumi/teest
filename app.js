function switchPage(pageId) {
    const pages = document.querySelectorAll('.page');
    const buttons = document.querySelectorAll('.tab-btn');
    
    pages.forEach(p => p.classList.remove('active'));
    buttons.forEach(b => b.classList.remove('active'));
    
    const targetPage = document.getElementById(`page-${pageId}`);
    if (targetPage) {
        targetPage.classList.add('active');
    }
    
    buttons.forEach(b => {
        if (b.getAttribute('onclick').includes(`'${pageId}'`)) {
            b.classList.add('active');
        }
    });
}

function normalizeArabicString(text) {
    if (!text) return "";
    return text
        .replace(/[\u064B-\u0652]/g, "")
        .replace(/[أإآأ]/g, "ا")
        .replace(/ى/g, "ي")
        .replace(/ة/g, "ه")
        .trim()
        .toLowerCase();
}

async function renderSurahList() {
    const container = document.getElementById("surah-list-container");
    if(!container) return;
    container.innerHTML = "<p style='text-align:center; color:var(--text-muted);'>جاري تحميل سور القرآن...</p>";
    
    try {
        const response = await fetch('assets/metadata.json');
        const quranMetadata = await response.json();
        
        container.innerHTML = "";
        
        let surahsList = [];
        if (Array.isArray(quranMetadata)) {
            surahsList = quranMetadata;
        } else if (quranMetadata.surahs && Array.isArray(quranMetadata.surahs)) {
            surahsList = quranMetadata.surahs;
        } else if (quranMetadata.data && Array.isArray(quranMetadata.data)) {
            surahsList = quranMetadata.data;
        } else {
            surahsList = Object.values(quranMetadata);
        }

        surahsList.forEach((s, index) => {
            if (!s || typeof s !== 'object') return;

            function findArabicName(obj) {
                if (typeof obj === 'string') {
                    if (/[\u0600-\u06FF]/.test(obj)) return obj;
                    return null;
                }
                if (obj && typeof obj === 'object') {
                    const commonKeys = ['ar', 'arabic', 'name_arabic', 'titleAr', 'name', 'text', 'title'];
                    for (let key of commonKeys) {
                        if (obj[key] && typeof obj[key] === 'string' && /[\u0600-\u06FF]/.test(obj[key])) {
                            return obj[key];
                        }
                    }
                    for (let key in obj) {
                        let res = findArabicName(obj[key]);
                        if (res) return res;
                    }
                }
                return null;
            }

            let surahName = findArabicName(s);
            
            if (surahName) {
                surahName = surahName.replace(/سورة/g, '').trim();
            } else {
                surahName = `${s.number || s.id || (index + 1)}`;
            }

            let surahNumber = s.number || s.id || s.surah_number || (index + 1);
            let versesCount = s.verses_count || s.ayahs_count || s.count || (s.verses ? s.verses.length : 0) || 0;
            let surahType = s.type === 'Meccan' || s.revelation_place === 'makkah' ? 'مكية' : 'مدنية';

            let card = document.createElement("div");
            card.className = "surah-card";
            card.onclick = () => openQuranReader(surahNumber, `سورة ${surahName}`);
            
            card.innerHTML = `
                <div>
                    <strong>${surahNumber}. سورة ${surahName}</strong>
                    <p style="font-size:0.8rem; color:var(--text-muted);">${surahType} ${versesCount ? '- آياتها ' + versesCount : ''}</p>
                </div>
                <span style="color:var(--gold)">📖</span>
            `;
            container.appendChild(card);
        });

        const searchInput = document.getElementById("quran-search");
        if (searchInput) {
            searchInput.addEventListener("input", (e) => {
                let val = normalizeArabicString(e.target.value);
                let cards = container.getElementsByClassName("surah-card");
                let cardIdx = 0;
                
                surahsList.forEach((s) => {
                    if (!s || typeof s !== 'object') return;
                    if (cards[cardIdx]) {
                        let currentCardName = cards[cardIdx].querySelector("strong").innerText;
                        let normName = normalizeArabicString(currentCardName);
                        if(normName.includes(val)) {
                            cards[cardIdx].style.display = "flex";
                        } else {
                            cards[cardIdx].style.display = "none";
                        }
                        cardIdx++;
                    }
                });
            });
        }
    } catch (err) {
        console.error("خطأ في تحميل الميتاداتا: ", err);
        container.innerHTML = "<p style='text-align:center; color:#ef4444;'>فشل تحميل قائمة السور.</p>";
    }
}

async function openQuranReader(suraId, suraName) {
    const container = document.getElementById("quran-reader-text");
    if(!container) return;
    
    document.getElementById("reader-sura-title").innerText = suraName;
    container.innerHTML = "<p style='text-align:center; color:var(--text-muted);'>جاري تحميل الآيات الكريمة...</p>";
    
    switchPage('quran-reader');
    
    try {
        const response = await fetch(`assets/surah/surah_${suraId}.json`);
        const suraData = await response.json();
        container.innerHTML = "";
        
        let verses = suraData.verses || suraData.text || suraData;
        
        verses.forEach((v, idx) => {
            let textLine = (typeof v === 'object') ? v.text : v;
            let span = document.createElement("span");
            span.innerHTML = `${textLine} <span class="ayah-num">${idx+1}</span> `;
            span.style.cursor = "pointer";
            
            span.onclick = () => { 
                navigator.clipboard.writeText(`${textLine} [${suraName}: آية ${idx+1}]`); 
                alert("تم نسخ الآية الكريمة لتبادلها"); 
            };
            container.appendChild(span);
        });

        localStorage.setItem("mora_last_sura_id", suraId);
        localStorage.setItem("mora_last_sura_name", suraName);
        
        let rBody = document.getElementById("reader-text-content");
        if(rBody) {
            rBody.scrollTop = 0;
            rBody.onscroll = () => {
                let pct = (rBody.scrollTop / (rBody.scrollHeight - rBody.clientHeight)) * 100;
                let line = document.getElementById("reader-progress-line");
                if(line) line.style.width = `${pct}%`;
            };
        }
    } catch (err) {
        console.error("خطأ في تحميل ملف السورة: ", err);
        container.innerHTML = "<p style='text-align:center; color:#ef4444;'>عذراً، فشل تحميل نص السورة.</p>";
    }
}

function updatePrayerTimes() {
    if (typeof prayTimes !== 'undefined') {
        prayTimes.setMethod('Egypt');
        let times = prayTimes.getTimes(new Date(), [30.0444, 31.2357], 2);
        if(document.getElementById('fajr-time')) {
            document.getElementById('fajr-time').innerText = times.fajr;
            document.getElementById('dhuhr-time').innerText = times.dhuhr;
            document.getElementById('asr-time').innerText = times.asr;
            document.getElementById('maghrib-time').innerText = times.maghrib;
            document.getElementById('isha-time').innerText = times.isha;
        }
    }
}

function initAzkarEngine() {
    const container = document.getElementById('azkar-container');
    if (!container) return;
    if (typeof azkarData !== 'undefined') {
        container.innerHTML = "";
        Object.keys(azkarData).forEach(key => {
            let section = document.createElement('div');
            section.className = 'zekr-card';
            section.innerHTML = `<strong>${key}</strong><span>➔</span>`;
            section.onclick = () => alert(azkarData[key][0].text || azkarData[key][0]);
            container.appendChild(section);
        });
    }
}

function updateMisbahaUI() {
    let count = localStorage.getItem('mora_misbaha_count') || 0;
    const elem = document.getElementById('misbaha-count');
    if(elem) elem.innerText = count;
}

function incrementMisbaha() {
    let count = parseInt(localStorage.getItem('mora_misbaha_count') || 0) + 1;
    localStorage.setItem('mora_misbaha_count', count);
    updateMisbahaUI();
}

function resetMisbaha() {
    localStorage.setItem('mora_misbaha_count', 0);
    updateMisbahaUI();
}
