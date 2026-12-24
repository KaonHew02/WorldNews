/* 世界报报看 · 共用核心：新闻整理 + 汇率。电脑版 (server.js) 和 Google 版 (Code.gs) 都用这一份。
   只做「算」的事，不碰网络和档案，所以两边都能跑。 */
if (typeof require !== 'undefined' && typeof COUNTRY_ROWS === 'undefined') {
  var _d = require('./core_data.js');
  var COUNTRY_ROWS = _d.COUNTRY_ROWS, T2S_FROM = _d.T2S_FROM, T2S_TO = _d.T2S_TO;
}
var Core = (function () {
  var TZ = 8 * 3600e3;                                   // 马来西亚时间
  var KEEP_H = 40;                                       // 只收最近 40 小时的新闻
  function dayOf(ms) { return new Date(ms + TZ).toISOString().slice(0, 10); }

  /* ---------- 国家 ---------- */
  var COUNTRIES = COUNTRY_ROWS.map(function (r) {
    var p = r.split('|');
    var c = { cc: p[0], zh: p[1], zhAlias: [p[1]].concat(p[2] ? p[2].split(',') : []), en: p[3] ? p[3].split(',') : [], region: p[4], ed: null };
    if (p[5]) {
      var m = p[5].split(':'), hl = m[0], ce = m[1];
      if (/^es-419-/.test(hl)) hl = 'es-419';
      c.ed = { url: 'https://news.google.com/rss/headlines/section/topic/NATION?hl=' + hl + '&gl=' + c.cc + '&ceid=' + c.cc + ':' + ce, lang: ce };
    }
    return c;
  });
  var BYCC = {}; COUNTRIES.forEach(function (c) { BYCC[c.cc] = c; });
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  COUNTRIES.forEach(function (c) {
    c.reEn = c.en.length ? new RegExp('(^|[^A-Za-z.])(' + c.en.map(esc).join('|') + ")(?![A-Za-z])", '') : null;
  });

  /* ---------- 新闻来源 ----------  id | 国家(可空) | 语言 | 名称 | 网址 | g=国际版 */
  var FEEDS = [
    'bbczh||zh|BBC 中文|https://feeds.bbci.co.uk/zhongwen/simp/rss.xml|g',
    'dwzh||zh|德国之声|https://rss.dw.com/rdf/rss-chi-all|g',
    'rfizh||zh|法广|https://www.rfi.fr/cn/rss|g',
    'cnaw||zh|中央社|https://feeds.feedburner.com/rsscna/intworld|g',
    'rthkw||zh|香港电台|https://rthk.hk/rthk/news/rss/c_expressnews_cinternational.xml|g',
    'voazh||zh|美国之音|https://www.voachinese.com/api/zm_yql-vomx-tpeybti|g',
    'unzh||zh|联合国新闻|https://news.un.org/feed/subscribe/zh/news/all/rss.xml|g',
    'gworld||zh|Google 新闻|https://news.google.com/rss/headlines/section/topic/WORLD?hl=zh-CN&gl=CN&ceid=CN:zh-Hans|g',
    'bbcw||en|BBC|https://feeds.bbci.co.uk/news/world/rss.xml|g',
    'aj||en|半岛电视台|https://www.aljazeera.com/xml/rss/all.xml|g',
    'f24||en|France 24|https://www.france24.com/en/rss|g',
    'cnaa||en|亚洲新闻台|https://www.channelnewsasia.com/api/v1/rss-outbound-feed?_format=xml&category=6511|r',
    'bbcas||en|BBC|https://feeds.bbci.co.uk/news/world/asia/rss.xml|r',
    'bbcaf||en|BBC|https://feeds.bbci.co.uk/news/world/africa/rss.xml|r',
    'bbcla||en|BBC|https://feeds.bbci.co.uk/news/world/latin_america/rss.xml|r',
    'bbcme||en|BBC|https://feeds.bbci.co.uk/news/world/middle_east/rss.xml|r',
    'bbceu||en|BBC|https://feeds.bbci.co.uk/news/world/europe/rss.xml|r',
    'euron||en|Euronews|https://www.euronews.com/rss|r',
    'merco||en|MercoPress|https://en.mercopress.com/rss/|r',
    'my1|MY|en|Malay Mail|https://www.malaymail.com/feed/rss/malaysia|',
    'my2|MY|ms|FMT|https://www.freemalaysiatoday.com/feed/|',
    'sg1|SG|en|海峡时报|https://www.straitstimes.com/news/singapore/rss.xml|',
    'sg2|SG|en|CNA|https://www.channelnewsasia.com/api/v1/rss-outbound-feed?_format=xml&category=10416|',
    'th1|TH|en|曼谷邮报|https://www.bangkokpost.com/rss/data/topstories.xml|r',
    'vn1|VN|vi|VnExpress|https://vnexpress.net/rss/tin-moi-nhat.rss|',
    'vn2|VN|en|VnExpress|https://e.vnexpress.net/rss/news.rss|',
    'id1|ID|en|安塔拉通讯社|https://en.antaranews.com/rss/news.xml|',
    'ph1|PH|en|Rappler|https://www.rappler.com/feed/|',
    'ph2|PH|en|Inquirer|https://www.inquirer.net/fullfeed|r',
    'la1|LA|en|Laotian Times|https://laotiantimes.com/feed/|r',
    'mm1|MM|en|伊洛瓦底|https://www.irrawaddy.com/feed|',
    'cn1|CN|zh|中新网|https://www.chinanews.com.cn/rss/china.xml|',
    'cn2|CN|zh|中新网|https://www.chinanews.com.cn/rss/society.xml|',
    'hk1|HK|zh|香港电台|https://rthk.hk/rthk/news/rss/c_expressnews_clocal.xml|',
    'tw1|TW|zh|中央社|https://feeds.feedburner.com/rsscna/politics|',
    'tw2|TW|zh|中央社|https://feeds.feedburner.com/rsscna/social|',
    'tw3|TW|zh|中央社|https://feeds.feedburner.com/rsscna/lifehealth|',
    'jp1|JP|en|日本时报|https://www.japantimes.co.jp/feed/|r',
    'kr1|KR|zh|韩联社|https://cn.yna.co.kr/RSS/news.xml|',
    'in1|IN|en|印度教徒报|https://www.thehindu.com/news/national/feeder/default.rss|',
    'lk1|LK|en|Ada Derana|https://www.adaderana.lk/rss.php|r',
    'kz1|KZ|en|Astana Times|https://astanatimes.com/feed/|',
    'tr1|TR|en|沙巴日报|https://www.dailysabah.com/rssFeed/home-page|r',
    'ir1|IR|en|德黑兰时报|https://www.tehrantimes.com/rss|r',
    'gb1|GB|en|BBC|https://feeds.bbci.co.uk/news/uk/rss.xml|',
    'ie1|IE|en|RTÉ|https://www.rte.ie/feeds/rss/?index=/news/|r',
    'de1|DE|en|德国之声|https://rss.dw.com/rdf/rss-en-ger|',
    'it1|IT|en|安莎社|https://www.ansa.it/english/news/english_nr_rss.xml|',
    'es1|ES|en|国家报|https://feeds.elpais.com/mrss-s/pages/ep/site/english.elpais.com/portada|r',
    'nl1|NL|en|DutchNews|https://www.dutchnews.nl/feed/|',
    'pl1|PL|en|Notes from Poland|https://notesfrompoland.com/feed/|',
    'fi1|FI|en|Yle|https://feeds.yle.fi/uutiset/v1/recent.rss?publisherIds=YLE_NEWS|',
    'se1|SE|en|The Local|https://feeds.thelocal.com/rss/se|',
    'ru1|RU|en|莫斯科时报|https://www.themoscowtimes.com/rss/news|',
    'ua1|UA|en|基辅独立报|https://kyivindependent.com/news-archive/rss/|',
    'us1|US|en|NPR|https://feeds.npr.org/1003/rss.xml|',
    'us2|US|en|BBC|https://feeds.bbci.co.uk/news/world/us_and_canada/rss.xml|',
    'ca1|CA|en|CBC|https://www.cbc.ca/webfeed/rss/rss-canada|',
    'mx1|MX|en|Mexico News Daily|https://mexiconewsdaily.com/feed/|',
    'cr1|CR|en|Tico Times|https://ticotimes.net/feed|r',
    'jm1|JM|en|Gleaner|https://jamaica-gleaner.com/feed/rss.xml|',
    'ar1|AR|en|布宜诺斯艾利斯时报|https://www.batimes.com.ar/feed|',
    'br1|BR|en|巴西通讯社|https://agenciabrasil.ebc.com.br/en/rss/ultimasnoticias/feed.xml|',
    'au1|AU|en|ABC|https://www.abc.net.au/news/feed/51120/rss.xml|',
    'nz1|NZ|en|RNZ|https://www.rnz.co.nz/rss/national.xml|',
    'fj1|FJ|en|FBC|https://www.fbcnews.com.fj/feed/|',
    'pg1|PG|en|Post-Courier|https://postcourier.com.pg/feed/|',
    'eg1|EG|en|Egypt Independent|https://www.egyptindependent.com/feed/|r',
    'ng1|NG|en|Premium Times|https://www.premiumtimesng.com/feed|',
    'gh1|GH|en|MyJoyOnline|https://www.myjoyonline.com/feed/|',
    'ke1|KE|en|Capital FM|https://www.capitalfm.co.ke/news/feed/|',
    'za1|ZA|en|Daily Maverick|https://www.dailymaverick.co.za/dmrss/|',
    'pk1|PK|en|黎明报|https://www.dawn.com/feeds/home|'
  ].map(function (r) { var p = r.split('|'); return { id: p[0], cc: p[1], lang: p[2], name: p[3], url: p[4], kind: p[5] }; });

  /* 分类新闻：e 娱乐、b 股票、s 体育、t 科技。home 2 = 一定算那一国；1 = 标题没讲哪一国才算；0 = 看标题 */
  var EDS = { MY: ['en', 'hl=en-MY&gl=MY&ceid=MY:en'], CN: ['zh', 'hl=zh-CN&gl=CN&ceid=CN:zh-Hans'], TW: ['zh', 'hl=zh-TW&gl=TW&ceid=TW:zh-Hant'], HK: ['zh', 'hl=zh-HK&gl=HK&ceid=HK:zh-Hant'], US: ['en', 'hl=en-US&gl=US&ceid=US:en'], KR: ['ko', 'hl=ko&gl=KR&ceid=KR:ko'] };
  var KF = [
    'e|MY|0|MY|@ENTERTAINMENT', 'e|MY|0|CN|(大马 OR 马来西亚) (艺人 OR 歌手 OR 演唱会 OR 电影) when:2d', 'e|HK|1|HK|@ENTERTAINMENT', 'e|TW|1|TW|@ENTERTAINMENT', 'e|CN|1|CN|@ENTERTAINMENT', 'e|KR|1|KR|@ENTERTAINMENT', 'e|US|1|US|@ENTERTAINMENT', 'e|TW|1||中央社|zh|https://feeds.feedburner.com/rsscna/stars',
    'b|MY|2|MY|("Bursa Malaysia" OR KLCI) when:1d', 'b|MY|2|CN|(马股 OR 大马股市 OR 富时综指) when:2d', 'b|MY|0|MY|@BUSINESS', 'b|US|2|CN|(美股 OR 道琼斯 OR 纳斯达克) when:1d', 'b|HK|2|CN|(港股 OR 恒生指数) when:1d', 'b|CN|2|CN|A股 when:1d', 'b|TW|1||中央社|zh|https://feeds.feedburner.com/rsscna/finance', 'b|US|1||CNBC|en|https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=15839069',
    's|MY|0|MY|@SPORTS', 's|MY|0|CN|(羽毛球 OR 羽球) when:1d', 's|CN|0|CN|@SPORTS', 's|GB|0||BBC|en|https://feeds.bbci.co.uk/sport/rss.xml', 's|TW|1||中央社|zh|https://feeds.feedburner.com/rsscna/sport',
    't|CN|0|CN|@TECHNOLOGY', 't|TW|0|TW|@TECHNOLOGY', 't|US|0|US|@TECHNOLOGY', 't|GB|0||BBC|en|https://feeds.bbci.co.uk/news/technology/rss.xml', 't|TW|0||中央社|zh|https://feeds.feedburner.com/rsscna/technology'
  ].map(function (r, i) {
    var p = r.split('|'), o = { id: 'cat-' + p[0] + i, cc: p[1], kind: 'k', cat: p[0], home: Number(p[2]), name: p[3] ? '' : p[4] }, e = EDS[p[3]], G = 'https://news.google.com/rss/';
    if (!e) { o.lang = p[5]; o.url = p[6]; } else { o.lang = e[0]; o.url = p[4][0] === '@' ? G + 'headlines/section/topic/' + p[4].slice(1) + '?' + e[1] : G + 'search?q=' + encodeURIComponent(p[4]) + '&' + e[1]; } return o;
  });
  /* 一般新闻也看标题分一分：很确定才分，分不出就不分 */
  var KRE = [
    ['s', /足球|篮球|羽毛球|羽球|网球|乒乓|排球|棒球|橄榄球|板球|高尔夫(?:球手|公开赛|巡回赛|名将)|拳击赛|拳王|世界杯|欧冠|英超|西甲|意甲|德甲|法甲|NBA|MLB|NFL|UFC|F1赛|一级方程式|奥运会|残奥|亚运|东运会|锦标赛|联赛|决赛|半决赛|球员|球队|球星|主教练|进球|守门员|前锋|转会|国家队/],
    ['b', /股市|股价|股票|股指|美股|港股|台股|日股|韩股|马股|A股|股份代码|综合指数|恒生指数|道琼斯|纳斯达克|标普500|日经指数|大马交易所|证券交易所|首次公开募股|\bIPO\b|涨停|跌停|派息|股息|市值/],
    ['e', /演唱会|歌手|歌星|女星|男星|影星|影后|影帝|艺人|演员|名导|票房|新片|电影|电视剧|韩剧|网飞|好莱坞|宝莱坞|奥斯卡(?:奖|最佳|影|提名|得主|获奖|金像)|格莱美|艾美奖|金球奖|选美|环球小姐|世界小姐|真人秀|专辑|K-?pop|防弹少年团|BLACKPINK/i],
    ['t', /人工智能|\bAI\b|AI(模型|芯片|晶片|代理|聊天)|ChatGPT|OpenAI|Anthropic|芯片|晶片|半导体|智能手机|iPhone|安卓|机器人|网络安全|黑客|数据泄露|SpaceX|太空船|火箭发射|自动驾驶/]
  ];
  function kindOf(t) { for (var i = 0; i < KRE.length; i++) if (KRE[i][1].test(t || '')) return KRE[i][0]; return ''; }
  function tag1(x) { if (x.k || x.raw) return 0; var k = kindOf(x.t); if (!k) return 0; x.k = k; return 1; }
  /* 已经有的新闻补上分类；it = 这次又看到的旧新闻（分类来源说它是哪一类） */
  function tagDay(day, its) { var n = 0, m = {}; (its || []).forEach(function (i) { if (i.seen && i.k) m[i.id] = i.k; }); day.items.forEach(function (x) { if (!x.k && m[x.id]) { x.k = m[x.id]; n++; } n += tag1(x); }); return n; }

  /* 每天要抓的全部网址。没有 Google 本国版的国家，用中文搜寻补 */
  function jobs() {
    var out = FEEDS.map(function (f) { return { id: f.id, cc: f.cc, lang: f.lang, name: f.name, url: f.url, kind: f.kind || 'c' }; });
    COUNTRIES.forEach(function (c) {
      if (c.ed) out.push({ id: 'ed' + c.cc, cc: c.cc, lang: /^zh/.test(c.ed.lang) ? 'zh' : c.ed.lang.slice(0, 2), name: '', url: c.ed.url, kind: 'ed' });
      else out.push({ id: 'se' + c.cc, cc: c.cc, lang: 'zh', name: '', url: 'https://news.google.com/rss/search?q=' + encodeURIComponent(c.zh + ' when:2d') + '&hl=zh-CN&gl=CN&ceid=CN:zh-Hans', kind: 'se' });
    });
    return out.concat(KF);
  }

  /* 第一轮抓不到新闻的小国，用英文再找一次（放宽到 4 天） */
  function fillJobs(items, days) {
    var has = {}; items.forEach(function (x) { if (x.kind !== 'k') (x.ccs || []).forEach(function (c) { has[c] = 1; }); });
    (days || []).slice(-1).forEach(function (d) { d.items.forEach(function (x) { if (!x.f) x.cc.forEach(function (c) { has[c] = 1; }); }); });
    return COUNTRIES.filter(function (c) { return !has[c.cc] && c.en.length; }).map(function (c) {
      return { id: 'en' + c.cc, cc: c.cc, lang: 'en', name: '', kind: 'en', keep: 96, url: 'https://news.google.com/rss/search?q=' + encodeURIComponent('intitle:"' + c.en[0] + '" when:4d') + '&hl=en-US&gl=US&ceid=US:en' };
    });
  }

  /* ---------- 文字处理 ---------- */
  var T2S = null;
  function t2s(s) {
    if (!T2S) { T2S = {}; var a = Array.from(T2S_FROM), b = Array.from(T2S_TO); for (var i = 0; i < a.length; i++) T2S[a[i]] = b[i]; }
    var o = ''; for (var ch of s) o += T2S[ch] || ch; return o;
  }
  var ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–', hellip: '…', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', middot: '·', eacute: 'é', bull: '•', pound: '£', euro: '€' };
  function unent(s) {
    return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, function (m, e) {
      if (e[0] === '#') { var n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''; }
      return ENT[e.toLowerCase()] || m;
    });
  }
  function clean(s) {
    s = (s || '').replace(/<!\[CDATA\[|\]\]>/g, '');
    s = unent(s); if (/&(#\d+|#x|[a-z]+);/i.test(s)) s = unent(s);
    return s.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function tag(x, t) { var m = x.match(new RegExp('<' + t + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + t + '>', 'i')); return m ? m[1] : ''; }
  function cut(s, n) {
    if (s.length <= n) return s;
    var h = s.slice(0, n), k = Math.max(h.lastIndexOf('。'), h.lastIndexOf('！'), h.lastIndexOf('？'), h.lastIndexOf('. '), h.lastIndexOf('! '), h.lastIndexOf('? '));
    if (k > n * 0.4) return h.slice(0, k + 1).trim();
    k = Math.max(h.lastIndexOf('，'), h.lastIndexOf('；'), h.lastIndexOf(', '), h.lastIndexOf(' '));
    return (k > n * 0.5 ? h.slice(0, k) : h).trim() + '…';
  }
  function tidyDesc(s) {
    return s.replace(/^（?[（(【\[]?[^）)】\]]{2,26}(電|电|報導|报道|讯|訊)[）)】\]]\s*/, '')
      .replace(/^韩联社.{0,18}电\s*/, '')
      .replace(/^本报讯[：:]\s*/, '')
      .replace(/^[A-Z][A-Z .,'\/-]{2,40}(, (Jan|Feb|Mar|Apr|May|June?|July?|Aug|Sept?|Oct|Nov|Dec)[a-z]*\.? \d{1,2})?\s*(\([^)]{2,20}\))?\s*[—–-]+\s*/, '')
      .replace(/(The post .* appeared first on .*|Continue reading.*|Read more.*|阅读更多.*|\[…\]|\[\.\.\.\]|\[&#8230;\])$/i, '').trim();
  }
  function hash(s) { var h = 5381, g = 52711; for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); h = (h * 33) ^ c; g = (g * 31 + c) | 0; } return (h >>> 0).toString(36) + (g >>> 0).toString(36); }
  function grams(s) { s = s.replace(/[\s，。、：；！？“”‘’「」《》（）()·—\-,.:;!?'"|]/g, '').toLowerCase(); var o = {}; for (var i = 0; i < s.length - 1; i++) o[s.substr(i, 2)] = 1; return o; }
  function sim(a, b) { var n = 0, x = 0, y = 0, k; for (k in a) { x++; if (b[k]) n++; } for (k in b) y++; return x && y ? n / Math.min(x, y) : 0; }

  /* ---------- 读 RSS ---------- */
  function parseFeed(xml, job, now) {
    var its = String(xml || '').match(/<item[\s>][\s\S]*?<\/item>|<entry[\s>][\s\S]*?<\/entry>/g) || [], out = [];
    for (var i = 0; i < its.length && out.length < 40; i++) {
      var x = its[i], t = clean(tag(x, 'title')); if (!t) continue;
      var tm = Date.parse(clean(tag(x, 'pubDate') || tag(x, 'dc:date') || tag(x, 'published') || tag(x, 'updated')).replace(/ (UT|Z)$/, ' GMT'));
      if (!tm || now - tm > (job.keep || KEEP_H) * 3600e3 || tm - now > 3 * 3600e3) continue;
      if (tm > now) tm = now;
      var u = clean(tag(x, 'link')) || (x.match(/<link[^>]+href="([^"]+)"/) || [])[1] || '';
      if (!/^https?:/.test(u)) u = '';
      var it = { job: job.id, kind: job.kind, cc: job.cc, lang: job.lang, t: t, d: '', u: u, src: job.name, time: tm, rank: out.length, hot: 1, rel: [] };
      var raw = tag(x, 'description') || tag(x, 'summary');
      if (/news\.google\.com/.test(job.url)) {
        var s = clean(tag(x, 'source')); if (s) { it.src = s; if (t.slice(-s.length - 3) === ' - ' + s) it.t = t.slice(0, -s.length - 3).trim(); }
        var lis = unent(raw.replace(/<!\[CDATA\[|\]\]>/g, '')).match(/<li>[\s\S]*?<\/li>/g) || [];
        it.hot = Math.max(1, lis.length);
        it.rel = lis.slice(1, 3).map(function (l) { return clean((l.match(/<a[^>]*>([\s\S]*?)<\/a>/) || [])[1] || ''); }).filter(Boolean);
      } else it.d = cut(tidyDesc(clean(raw)), 300);
      it.t = it.t.replace(/^\d{1,2}:\d\d(:\d\d)?\s*/, '').replace(/^财联社.{0,10}电，?\s*/, '').replace(/^【(.+)】$/, '$1').replace(/_(股市直击|公司新闻|财经|上观新闻|中国网|新浪财经)(_.*)?$/, '');
      if (it.d && (it.d === it.t || it.d.length < 12)) it.d = '';
      if (job.lang === 'zh') { it.t = t2s(it.t); it.d = t2s(it.d); it.rel = it.rel.map(t2s); it.src = t2s(it.src); }
      out.push(it);
    }
    return out;
  }

  /* 这条新闻讲哪个国家：看标题，标题没有就看内文 */
  function detect(it) {
    function find(s) {
      var r = [];
      COUNTRIES.forEach(function (c) {
        var p = -1;
        if (it.lang === 'zh') c.zhAlias.forEach(function (a) { var k = s.indexOf(a); if (k >= 0 && (p < 0 || k < p)) p = k; });
        else if (c.reEn) { var m = c.reEn.exec(s); if (m) p = m.index; }
        if (p >= 0) r.push([p, c.cc]);
      });
      r.sort(function (a, b) { return a[0] - b[0]; });
      var o = r.map(function (x) { return x[1]; });
      if (o.indexOf('SS') >= 0) o = o.filter(function (c) { return c !== 'SD'; });
      if (o.indexOf('GQ') >= 0 || o.indexOf('GW') >= 0 || o.indexOf('PG') >= 0) o = o.filter(function (c) { return c !== 'GN'; });
      if (o.indexOf('DO') >= 0) o = o.filter(function (c) { return c !== 'DM'; });
      if (o.indexOf('NG') >= 0) o = o.filter(function (c) { return c !== 'NE'; });
      return o;
    }
    var a = find(it.t); return (a.length ? a : find(it.d)).slice(0, 2);
  }

  /* raw: {jobId: xml文字}。回传还没翻译的新闻，每国只留最重要的几条 */
  /* 不是新闻的东西：天气预报页、百科、球赛直播页、航班表、社交贴文、赔率 */
  var JUNK_SRC = /britannica|accuweather|minutecast|weather\.com|flyteam|facebook|instagram|tiktok|youtube|reddit|nfhs|dazn|^tod$|梅花网|球迷屋|生物通|懂球帝|flashscore|sofascore|24直播|wikipedia|维基百科|tripadvisor|trip\.com|skyscanner|numbeo|worldometer|直播吧/i;
  var JUNK_T = /minutecast|https?:\/\/|时刻表|转播时间表|直播频道|股价行情|股票股价_|直播录像|在线观看|录像回放|(vs\.?|对阵).{0,40}(直播|观看|数据统计|赔|live|stream|watch)|(观看|watch|live stream).{0,30}\svs\.?\s|\bU-?1\d\b.{0,30}\bvs\b|欧赔|彩票开奖|星座运势|exchange rate today|weather (forecast|today)$|\| ?(map|地图)/i;
  var MYSRC = /The Star|NST|New Straits|Malay Mail|Free Malaysia|The Edge|Bernama|BusinessToday|Borneo|Sarawak|Malaysiakini|KLSE|星洲|东方日报|China Press|中国报|南洋|光华|诗华/i;
  var JUNK_B = /融资余额|融券|大宗交易|股吧|K线|龙虎榜|资金流向一览|行情走势|股票价格|目标价|荐股|stock price,? (quote|today)|price target/i;
  function junk(it) { return JUNK_SRC.test(it.src || '') || JUNK_T.test(it.t || '') || String(it.t || '').length < 5; }
  function collect(raw, now, known, list) {
    var all = [], js = {}; (list || jobs()).forEach(function (j) { js[j.id] = j; });
    Object.keys(raw).forEach(function (id) { if (js[id]) all = all.concat(parseFeed(raw[id], js[id], now)); });
    var per = {}, res = [];
    all.forEach(function (it) {
      if (junk(it)) return;
      it.id = hash((it.u && !/news\.google/.test(it.u) ? it.u.replace(/[?#].*$/, '') : it.t));
      if (it.kind === 'g' || it.kind === 'r') {
        var f = detect(it);
        if (it.kind === 'r' && it.cc) it.ccs = f.length ? f : [];          // 这家报纸也写外国新闻
        else it.ccs = f;
      } else if (it.kind === 'se') {
        var c = BYCC[it.cc]; if (!c.zhAlias.some(function (a) { return it.t.indexOf(a) >= 0; })) return;
        it.ccs = [it.cc];
      } else if (it.kind === 'k') {
        var J = js[it.job], w = J.home === 2 ? [] : detect(it); if (J.cat === 'b' && JUNK_B.test(it.t)) return;
        it.k = J.cat; it.ccs = w.length ? w : J.home || (J.cat === 'b' && MYSRC.test(it.src)) ? [it.cc] : [];
      } else it.ccs = [it.cc];
      if (it.kind !== 'g' && it.kind !== 'k' && !it.ccs.length) return;
      it.g = it.kind === 'g' ? 1 : 0;
      it.w = it.hot * 0.9 + (it.d ? 1.6 : 0) + Math.max(0, 8 - it.rank) * 0.45 + (it.g ? 1.2 : 0);
      var key = it.k ? 'k:' + it.k : it.ccs[0] || '--'; (per[key] = per[key] || []).push(it);
    });
    Object.keys(per).forEach(function (k) {
      var kk = k.slice(0, 2) === 'k:', cap = kk ? 60 : k === 'MY' ? 26 : k === '--' ? 24 : BYCC[k] && BYCC[k].ed ? 14 : 9;
      var seen = {}, n = 0, perJob = {};
      per[k].sort(function (a, b) { return b.w - a.w; }).forEach(function (it) {
        if (seen[it.id] || n >= cap) return;
        perJob[it.job] = (perJob[it.job] || 0) + 1; if (perJob[it.job] > (kk ? 14 : k === 'MY' ? 11 : 8)) return;
        seen[it.id] = 1; n++;
        if (known && known[it.id]) { res.push({ id: it.id, seen: 1, w: it.w, hot: it.hot, k: it.k, kind: it.kind }); return; }
        res.push(it);
      });
    });
    return res;
  }

  /* ---------- 翻译：同语言的排成一批，一行一句 ---------- */
  function batches(items, max) {
    max = max || 3800; var by = {}, out = [];
    items.forEach(function (it) {
      if (it.seen || it.lang === 'zh') return;
      function add(f, s) { if (!s) return; s = s.replace(/[\r\n]+/g, ' '); (by[it.lang] = by[it.lang] || []).push({ it: it, f: f, s: s }); }
      add('t', it.t); add('d', it.d); if (it.rank < 3) it.rel.forEach(function (r, i) { add('r' + i, r); });
    });
    Object.keys(by).forEach(function (l) {
      var cur = null;
      by[l].forEach(function (p) {
        if (!cur || cur.len + p.s.length + 1 > max || cur.parts.length >= 60) { cur = { lang: l, len: 0, parts: [] }; out.push(cur); }
        cur.parts.push(p); cur.len += p.s.length + 1;
      });
    });
    out.forEach(function (b) { b.text = b.parts.map(function (p) { return p.s; }).join('\n'); });
    return out;
  }
  function applyBatch(b, text) {
    var L = String(text || '').split('\n').map(function (x) { return x.trim(); });
    if (L.length !== b.parts.length) return false;
    b.parts.forEach(function (p, i) {
      var v = t2s(clean(L[i])); if (!v) return;
      if (p.f === 't') { p.it.o = p.it.t; p.it.tz = v; }
      else if (p.f === 'd') p.it.dz = v;
      else { p.it.relz = p.it.relz || []; p.it.relz.push(v); }
    });
    return true;
  }

  /* ---------- 并进每天的报纸 ---------- */
  function finish(items) {
    return items.filter(function (it) { return !it.seen; }).map(function (it) {
      var zh = it.lang === 'zh', s = zh ? it.d : (it.dz || ''), rel = zh ? it.rel : (it.relz || []);
      s = cut(tidyDesc(s), 130);
      var o = { id: it.id, cc: it.ccs, t: zh ? it.t : (it.tz || it.t), s: s, src: it.src, u: it.u, time: it.time, hot: it.hot, w: Math.round(it.w * 10) / 10 };
      if (it.g) o.g = 1; if (it.k) { o.k = it.k; o.f = 1; }                    // f = 只在分类来源看到，不放进「国家」
      if (!zh && !it.tz) { o.raw = it.lang; if (it.d) o.d = cut(it.d, 260); }     // 没翻译成功：先放原文，晚一点自动再翻
      if (!s && rel.length) o.rel = rel.map(function (r) { return cut(r, 60); });
      return o;
    });
  }
  /* 还没翻的，排回去再翻一次 */
  function rawOf(day) {
    return day.items.filter(function (x) { return x.raw; }).map(function (x) {
      var c = BYCC[x.cc[0]], l = x.raw === 1 ? (c && c.ed ? c.ed.lang.slice(0, 2) : 'en') : x.raw;
      return { lang: l === 'zh' ? 'en' : l, t: x.t, d: x.d || '', rel: [], rank: 9, x: x };
    });
  }
  function rawDone(its) { var n = 0; its.forEach(function (i) { if (!i.tz) return; i.x.t = i.tz; if (i.dz) i.x.s = cut(tidyDesc(i.dz), 130); delete i.x.raw; delete i.x.d; tag1(i.x); n++; }); return n; }
  function mergeInto(day, fresh) {
    var items = day.items.slice(), byId = {}; items.forEach(function (x) { byId[x.id] = x; });
    fresh.forEach(function (n) {
      if (byId[n.id]) { var e = byId[n.id]; e.hot = Math.max(e.hot, n.hot); if (e.raw && !n.raw) { e.t = n.t; e.s = n.s; delete e.raw; delete e.d; } if (n.k && !e.k) e.k = n.k; if (!n.f) delete e.f; return; }
      items.push(n); byId[n.id] = n;
    });
    /* 同一件事很多家报：留一条，报的家数加起来 */
    var gr = items.map(function (x) { return grams(x.t); }), drop = {}, idx = {};
    items.forEach(function (x, i) { (x.cc.length ? x.cc : ['--']).forEach(function (c) { (idx[c] = idx[c] || []).push(i); }); });
    Object.keys(idx).forEach(function (c) {
      var L = idx[c]; for (var i = 0; i < L.length; i++) for (var j = i + 1; j < L.length; j++) {
        var a = L[i], b = L[j]; if (drop[a] || drop[b] || a === b) continue;
        if (sim(gr[a], gr[b]) < 0.43) continue;
        var A = items[a], B = items[b], keepA = (A.s ? 1 : 0) !== (B.s ? 1 : 0) ? !!A.s : A.w >= B.w, K = keepA ? A : B, X = keepA ? B : A;
        K.hot = Math.max(K.hot, X.hot) + 1; K.w = Math.max(K.w, X.w) + 1.5; if (X.g) K.g = 1; if (!K.k && X.k) K.k = X.k; if (!X.f) delete K.f;
        X.cc.forEach(function (q) { if (K.cc.indexOf(q) < 0 && K.cc.length < 2) K.cc.push(q); });
        K.also = (K.also || []).concat([X.id], X.also || []);
        drop[keepA ? b : a] = 1;
      }
    });
    items = items.filter(function (_, i) { return !drop[i]; }); items.forEach(tag1);
    items.sort(function (a, b) { return b.w - a.w; });
    return { date: day.date, updated: day.updated, items: items };
  }
  /* 分到每一天。has = 已经有的日子；太旧又没有那天的报纸，就放进昨天，不会冒出只有几条的旧日子 */
  function split(fresh, has, now) { var o = {}, y = dayOf((now || Date.now()) - 864e5); fresh.forEach(function (n) { var d = dayOf(n.time); if (d < y && !(has && has[d])) d = y; (o[d] = o[d] || []).push(n); }); return o; }
  function knownIds(days) { var k = {}; days.forEach(function (d) { d.items.forEach(function (x) { if (!x.raw) { k[x.id] = 1; } (x.also || []).forEach(function (i) { k[i] = 1; }); }); }); return k; }
  function headline(day) {
    var g = day.items.filter(function (x) { return x.g && !x.raw; }).slice(0, 3);
    if (g.length < 3) day.items.forEach(function (x) { if (g.length < 3 && !x.raw && !x.f && g.indexOf(x) < 0) g.push(x); });
    var cs = {}; day.items.forEach(function (x) { x.cc.forEach(function (c) { cs[c] = 1; }); });
    return { date: day.date, updated: day.updated, raw: day.items.filter(function (x) { return x.raw; }).length, count: day.items.length, countries: Object.keys(cs).length, top: g.map(function (x) { return x.t; }) };
  }

  /* ---------- 汇率 ---------- */
  var CUR = 'CNY HKD MOP TWD VND THB JPY KRW AUD NZD EUR SGD USD GBP CHF IDR PHP INR KHR LAK MMK BND CAD TRY AED SAR QAR EGP ZAR NOK SEK DKK ISK CZK HUF PLN RUB MXN BRL LKR NPR MVR'.split(' ');
  function rateUrl(d) { return 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@' + d + '/v1/currencies/myr.min.json'; }
  var RATE_BACKUP = 'https://open.er-api.com/v6/latest/MYR';
  function pickRates(j) {
    var s = j && (j.myr || j.rates); if (!s) return null; var o = {};
    CUR.forEach(function (c) { var v = Number(s[c.toLowerCase()] || s[c]); if (v > 0) o[c] = Number(v.toPrecision(8)); });
    return o.CNY && o.USD ? o : null;
  }
  /* 花费记录网页要的汇率写法 */
  var SPEND = [];
  function spendWrites(rates, rateDate, today, now, list) {
    return (list || SPEND).filter(function (s) { return today <= s.end && rates[s.cur]; }).map(function (s) {
      var v = s.mode === 'myr' ? 1 / rates[s.cur] : rates[s.cur]; v = Number(v.toFixed(s.dp));
      var p = rateDate.split('-'), src = '自动更新 · ' + (+p[1]) + '月' + (+p[2]) + '日的汇率';
      return { page: s.page, today: today, rate: { rate: v, at: now, src: src }, main: { rate: v, date: today, at: now, src: src } };
    });
  }

  return { kindOf: kindOf, tagDay: tagDay, KF: KF, COUNTRIES: COUNTRIES, BYCC: BYCC, FEEDS: FEEDS, CUR: CUR, dayOf: dayOf, jobs: jobs, fillJobs: fillJobs, parseFeed: parseFeed, collect: collect, batches: batches, applyBatch: applyBatch,
    finish: finish, rawOf: rawOf, rawDone: rawDone, split: split, mergeInto: mergeInto, knownIds: knownIds, junk: junk, headline: headline, t2s: t2s, rateUrl: rateUrl, RATE_BACKUP: RATE_BACKUP, pickRates: pickRates, SPEND: SPEND, spendWrites: spendWrites };
})();
if (typeof module !== 'undefined') module.exports = Core;
