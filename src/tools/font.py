"""标题字体缺字时跑一次：python tools/font.py，再 node tools/build.js（字体 ZCOOL KuaiLe，OFL 授权）"""
import json, os, re, subprocess, sys
from fontTools.ttLib import TTFont
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); rd = lambda *a: open(os.path.join(R, *a), encoding='utf8').read()
MORE = '安徽合肥黄山福建州厦门泉漳甘肃兰敦煌张掖嘉峪关广东深圳珠海潮汕佛顺德韶西南宁桂林阳朔北贵遵义黔苗寨河石家庄秦皇岛承开封洛龙哈尔滨漠雪乡湖武汉宜昌恩施长沙岳衡凤凰江苏京扬无锡镇九婺源景吉延边辽大连沈丹内蒙古呼和浩特伦贝青藏拉萨林芝日喀则珠峰山东济泰烟威曲阜太原平遥五台大同云冈陕华延安川都稻城亚丁乐眉峨阆中自贡宜宾天津新疆乌鲁木齐伊犁喀什云昆明丽香格里拉腾冲版纳浙杭绍兴金乌镇舟普陀温重庆涪台湾北中南高雄花莲垦丁日月潭阿里港澳氹仔本东京大阪名古屋福冈冲绳箱根镰仓富士神户奈良札幌函馆韩国首尔釜济州泰曼谷清迈莱芭提雅普吉甲米苏梅越胡志明河内岘会下龙芽庄大叻富沙巴新加坡马来西亚吉隆坡槟怡保六兰卡威亚庇登嘉楼热浪刁曼仙本那古晋印尼巴厘雅加达日惹菲律宾长滩宿务薄荷柬埔寨吴哥暹粒老挝琅勃缅甸仰光蒲甘印度尼泊尔加德满都不丹斯里兰卡马代夫蒙乌兹别克土耳其伊坦布卡帕多奇亚迪拜阿布扎比约旦佩特拉埃及开罗摩洛哥突尼斯肯南非好望角英国伦敦爱堡尔兰法巴黎尼斯德柏慕尼黑瑞士苏黎世因特拉肯奥地利维也纳萨尔茨哈修塔意大利罗马佛伦萨威尼斯米葡萄牙里斯本波荷阿姆丹布拉格捷匈牙佩希腊雅典圣托冰岛挪芬麦哥本哈根俄罗莫科彼得美纽约洛杉矶旧金夏威夷黄石加拿温哥华多伦墨西秘鲁智玻利维亚根廷澳洲悉尼尔本凯恩斯珀塔斯马尼奥克皇后基督第一二三四五六七八九十次春夏秋冬滑雪跳伞自驾游船跟和与家人朋友妈爸姐妹我们最新终行程攻略打卡花费记录订位整理清单手信礼物机票酒店价钱预算文案旧版慢全球旅月历岁生日指'
txt = ''.join([rd('web', 'app.js'), rd('web', 'index.html'), re.sub(r'"s":\{[^{}]*\}', '', rd('data', 'places.json')), rd('countries.txt'), MORE]); src = os.path.join(R, 'tools', 'ZCOOLKuaiLe-Regular.ttf')
old = {chr(c) for c in TTFont(os.path.join(R, 'web', 'kl.woff2')).getBestCmap()}; ch = ''.join(sorted((set(txt) | old) - {'\n', '\r', '\t'})); tf = os.path.join(R, 'tools', '_c.txt'); open(tf, 'w', encoding='utf8').write(ch)
for f in ('woff2', 'woff'): subprocess.check_call([sys.executable, '-m', 'fontTools.subset', src, '--text-file=' + tf, '--flavor=' + f, '--output-file=' + os.path.join(R, 'web', 'kl.' + f), '--layout-features=*'])
os.remove(tf); cm = TTFont(os.path.join(R, 'web', 'kl.woff2')).getBestCmap(); full = TTFont(src).getBestCmap(); need = {c for c in txt if '\u4e00' <= c <= '\u9fff'}
print('字数', len(cm), '字体本来就没有的字', ''.join(sorted(c for c in need if ord(c) not in full)), '还缺', ''.join(sorted(c for c in need if ord(c) not in cm and ord(c) in full)))
