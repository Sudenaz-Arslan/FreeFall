# 🍰 Freefall

**Fiyatı her blokta düşen son dakika ürünleri ve senin yerine kapan yapay zekâ ajanları, Monad üzerinde.**

*Last-minute leftovers whose price drops every block, plus AI shopping agents that buy for you within on-chain spending limits. Built on Monad testnet at Monad Blitz Kayseri v2.*

---

## Sorun

Pastaneler ve fırınlar her akşam satılmayan pasta, ekmek ve kruvasanı çöpe atıyor. İndirim yapmak istiyorlar ama ne kadar indirim yapacaklarını bilmiyorlar. Müşteriler de "ne zaman ucuzlayacak?" diye sürekli kontrol edemiyor.

## Çözüm

1. **Satıcı ürünü listeler.** Başlangıç fiyatını, taban fiyatı ve süreyi girer.
2. **Fiyat her blokta düşer.** Fiyat zincirdeki blok numarasından hesaplanır, kimse elle değiştiremez.
3. **İlk alan kazanır.** İnsan ya da ajan, kim önce alırsa ürün onundur. Geç kalanların denemesi reddedilmez, zincire "kaçırdı" (`Missed`) olarak kaydedilir.
4. **Ajanın senin yerine bekler.** Kullanıcı bir ajana yetki verir ve kontratta ürün başı ile toplam harcama limiti koyar. Ajan bu limitin dışına çıkamaz.

## Neden Monad?

- **Yaklaşık 0,3 saniyelik bloklar** sayesinde fiyat gerçekten "akıyor". Yavaş bir zincirde düşen fiyat açık artırması anlamsız olurdu.
- **Yaklaşık 0,6 saniyede kesinlik** ile "kim önce aldı?" sorusunun cevabı anında ve tartışmasız belli olur.
- **Düşük ücretler** sayesinde ajanlar sık sık deneyebilir. Kaçırılan denemeler bile zincire yazılıyor ve sahnede canlı sayılıyor.
- Monad burada sadece ödeme için kullanılmıyor. **Fiyat, sıralama ve ajan yetkileri** tamamen kontratta.

## Ajanlar

Üç farklı karakterde ajan aynı ürünler için yarışıyor:

| Ajan | Strateji |
|---|---|
| 🐇 Sabırsız | Fiyat başlangıcın %70'ine inince hemen alır |
| 🐢 Cimri | Tabana çok yakın olana kadar bekler |
| 🦊 Akıllı | Rakiplerin kaçırdığı denemeleri izler. Rekabet artarsa erken, süre azalırsa daha agresif davranır |

Ajanlar yeni blokları yarım saniyede bir okur, `Sold` / `Missed` / `Listed` olaylarını izler ve `buyFor` çağrısını sabit gas limitiyle gönderir. Her kararın gerekçesi canlı panoya yazılır.

## Mimari

```
packages/foundry/contracts/Freefall.sol   Akıllı kontrat (liste, düşen fiyat, alım, ajan limitleri)
packages/foundry/test/Freefall.t.sol      Kontrat testleri (8 test)
packages/nextjs/app/showcase/             Vitrin: düşen fiyatlı ürünler, bakiye yükle, al
packages/nextjs/app/my-agent/             Ajanım: ajana yetki ver, ürün başı ve toplam limit koy
packages/nextjs/app/bakery/               Fırın: satıcı ürün listeler
packages/nextjs/app/stage/                Canlı pano: fiyat, ajan düşünceleri, sayaçlar, insan vs ajan
agent/                                    3 yapay zekâ alışveriş ajanı (TypeScript + viem)
```

**Kontrat (Monad testnet, zincir 10143):** [`0xc6fd2bdbcf7e59801eea6675ff953a795caba56e`](https://testnet.monadvision.com/address/0xc6fd2bdbcf7e59801eea6675ff953a795caba56e)

Temel fonksiyonlar: `createListing`, `currentPrice`, `buy`, `deposit`, `withdraw`, `setAgent`, `buyFor`
Olaylar: `Listed`, `Sold(id, buyer, price, byAgent)`, `Missed(id, trier)`

Fiyat formülü:
`fiyat = başlangıç - (başlangıç - taban) × geçen_blok / süre` (süre bitince taban fiyat)

## Çalıştırma

```bash
# Web arayüzü
yarn install
yarn start                # http://localhost:3000, pano: /stage

# Ajanlar
cd agent
npm install
npm run mock              # zincire bağlanmadan deneme modu
cp .env.example .env      # kontrat adresi ve ajan anahtarlarını doldur
npm run setup             # her ajan bakiye yatırır ve limitini kaydeder
npm start                 # gerçek Monad testnet

# Yardımcı komutlar (agent klasöründe)
npx tsx listele.ts "Çikolatalı pasta" 0.05 0.01 150   # terminalden ilan aç
npx tsx bakiye.ts         # ajan cüzdanlarının MON bakiyesi
npx tsx limit.ts          # kullanıcının kontrat bakiyesi ve ajan limitleri
```

## Testler

```bash
yarn foundry:test         # 8 kontrat testi
yarn next:check-types     # arayüz tip kontrolü
```

Test edilenler: fiyatın bloklarla düşmesi, hatalı ilanın reddedilmesi, insan alıcının önce bakiye yatırması, ajanın limit içinde alması, toplam limitin aşılamaması, yetkisiz ajanın reddedilmesi, geç kalanın `Missed` olarak kaydedilmesi, bakiye çekme.

> ⚠️ `.env` dosyası ajanların özel anahtarlarını içerir ve repoya eklenmez. Sadece test cüzdanları kullanın.

## Gelecek

Bugün pasta ve ekmek. Aynı model son dakika otel odası, otobüs ve uçak bileti, boş kalan randevu saatleri gibi "süresi dolunca değeri sıfırlanan" her şey için çalışır.

## Ekip

- **Feyza:** akıllı kontrat, Vitrin / Ajanım / Fırın sayfaları
- **Sude:** yapay zekâ ajanları, sahne panosu, sunum

Monad Blitz Kayseri v2 için Scaffold-ETH 2 ile geliştirildi.
