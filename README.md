# Denezo Client (launcher) v0.3.1

Minecraft **1.21.11 Fabric** için Denezo temalı launcher. Windows'ta çalışır.

## Neler var
- **Oyna ekranı:** Fareyle çevrilen 3B karakter (kendi skin'in), tek kişilik dünya ve sunucu listesi, tek tık oyna, hızlı giriş.
- **Mod kütüphanesi:** Modrinth ve CurseForge'da ara, tek tıkla kur. Gerekli bağımlılıklar kendiliğinden kurulur. Kurulu modları aç/kapat/sil.
- **Sunucular + şifre kaydedici:** Adres, giriş komutu ve şifre kaydet. Şifre Windows hesabına bağlı olarak şifrelenir.
- **Otomatik giriş ve yeniden bağlanma:** DenezoEsp modu ile çalışır (BETA 4.9 ve üstü).
- **Tuş atamaları:** Oyunu açmadan DenezoEsp ve temel oyun tuşlarını değiştir (`options.txt`'ye yazar).
- **Ayarlar:** RAM, Java yolu (boşsa Java otomatik indirilir), Sodium/Lithium/Iris/Mod Menu seçimi, arka plan resmi.
- İlk oyunda Minecraft, Fabric, kütüphaneler, Java ve seçili modlar kendiliğinden indirilir.

## Jar ve kurulum dosyasını derleme (GitHub, bilgisayarına bir şey kurmadan)
1. DenezoEsp'i derleyip `DenezoEsp-BETA-0.4.9.jar` dosyasını al, bu klasördeki `bundled-mods` içine koy.
2. Bu klasörün içindekileri yeni bir GitHub reposuna yükle (`.github` gizli klasörü dahil, `node_modules` ve `dist` hariç).
3. **Actions** sekmesinde "Build launcher" çalışır. Bitince **DenezoClient** dosyasını indir: içinde `Denezo-Client-Setup-0.2.0.exe` (kurulum) ve `Denezo-Client-0.2.0-portable.exe` var.

## Microsoft girişi için Azure Client ID (bir kerelik)
Microsoft girişi için kendi uygulama kaydın gerekir:
1. portal.azure.com > Microsoft Entra ID > Uygulama kayıtları > Yeni kayıt.
2. Hesap türü: **Herhangi bir kuruluş dizinindeki hesaplar ve kişisel Microsoft hesapları**.
3. Kimlik doğrulama sayfasında **Genel istemci akışlarına izin ver = Evet**.
4. **Uygulama (istemci) kimliği**ni launcher'da Ayarlar > Azure Client ID alanına yapıştır.
5. **Önemli:** Mojang, yeni uygulama kimliklerini elle onaylıyor. Onaylanana kadar giriş "Invalid app registration" hatası verebilir. Başvuru formu: aka.ms/mce-reviewappid. Onay günler sürebilir.

Microsoft girişi için hesabında Minecraft Java Edition olmalı. Çevrimdışı giriş de vardır (sadece isim): tek kişilik, LAN ve çevrimdışı (offline-mode) sunucular içindir; şifreli sunucular Microsoft hesabı ister.

## Gizlilik
- Oturum bilgisi ve sunucu şifreleri Windows'un şifreleme servisiyle (DPAPI) şifrelenir ve sadece bu bilgisayarda açılır.
- Şifre oyuna diske yazılmadan, sadece oyun sürecinin ortam değişkeniyle verilir.
- Şifreyi giriş komutuyla sunucuya göndermek sunucu yönetiminin komutu görebileceği anlamına gelir. Başka yerde kullandığın şifreyi kaydetme.

## Geliştirme
`npm install`, `npm test` (ağ olmadan, sahte sunucularla 28 test), `npm start` (arayüzü aç).
Veriler `%APPDATA%\.denezoclient` içinde durur.

## Performans (v0.3.1)
"Performans" sekmesi: hazır ayarlar (Standart / Dengeli / Maksimum), JVM profili (G1 ayarlı veya ZGC), çizim ve simülasyon mesafesi, FPS sınırı, VSync, düşük detay, ek FPS modları (Sodium, Lithium, FerriteCore, ModernFix, Entity Culling, ImmediatelyFast, Dynamic FPS, Krypton) ve Windows'ta oyunun hangi ekran kartını kullanacağı (Windows Grafik ayarlarına yazılır).
**Belirli bir FPS (ör. 1500) garanti edilemez**; sonuç donanıma ve dünyaya bağlıdır. Bu sekme yalnızca elinden gelen en iyi ayarı yapar. Bazı modların 1.21.11 sürümü henüz çıkmamış olabilir; böyle olursa başlatma sırasında uyarı çıkar.

## Mod doktoru
Oyun açılırken (kapatılabilir) ve "Şimdi kontrol et ve düzelt" ile mods klasörü taranır: eksik bağımlılık Modrinth'ten kurulur, eski bağımlılık güncellenir, aynı modun eski kopyaları, yanlış Minecraft sürümü için yapılmış modlar ve birbiriyle çakışan modlar kapatılır. Hiçbir şey silinmez; kapatılan dosya `.jar.disabled` olur (Kütüphane'den geri açılır). Forge/NeoForge modları Fabric'te çalışmaz, yalnızca uyarılır.

## Skin, kaynak paketleri ve shader'lar (v0.3.1)
- Ana menüde 3B karakter, "Hoş geldin" başlığı ve sağ üstte hesap rozeti (Premium / Çevrimdışı) görünür.
- Skin: Microsoft hesabında skin kendiliğinden gelir. Çevrimdışı hesapta "Skin" düğmesinden başka bir Minecraft adının skinini bulabilir veya kendi 64x64 PNG dosyanı seçebilirsin. Çevrimdışı sunucuda başkalarının gördüğü skin sunucuya bağlıdır.
- Kütüphane üç sekmedir: Modlar, Kaynak paketleri, Shader paketleri (Modrinth ve CurseForge). Kaynak paketi kurunca oyunda kendiliğinden açılır. Shader kurunca Iris ve Sodium açılır, paket seçili gelir.

## Yeni ana ekran (v0.3.1)
Sade koyu tema, altta yüzen menü (ikonlar, seçili olanın adı görünür), büyük kahraman kartı (3B karakter, OYNA düğmesi, yanındaki ok ile dünya/sunucu seçimi) ve altında "Tekrar katıl" kartları. Arka plan resmi seçersen kahraman kartında görünür.

## v0.4.0
- **Zorunlu paketler** ekranı: Denezo Client modu, Fabric API ve Sodium kurulmadan oyun başlamaz. "Hepsini kur" tek tuşla indirir (ilerleme çubuğuyla). Sodium artık kapatılamaz.
- **En hızlı ayarlar** (Performans sayfasında açılıp kapanır, varsayılan açık): her açılışta Sodium ayarları en hıza alınır (`config/sodium-options.json`, diğer anahtarlar korunur) ve oyunu kasan ayarlar kapatılır: hızlı grafik, AO, gölge, parçacık, uzak varlıklar, mipmap, biyom karışımı. Not: Sodium ayar anahtarları kendi sürümüne göre değişebilir; tanınmayan anahtar yok sayılır.

## v0.3.6
- Anahtar: Kütüphane > Modlar > "🔑 Anahtar". Doğru anahtar girilirse kilitli Denezo paketi silinebilir (✕). Silinince açılışta tekrar kurulmaz; "Geri yükle" ya da "🔓 Kilidi kapat" ile geri gelir. Anahtar kodda düz yazı değil, scrypt özeti olarak durur.

## v0.3.5
- Kilitli paket artık oyuncunun `mods` klasöründe durmaz: launcher kendi `locked-mods` klasöründe tutar ve oyuna `-Dfabric.addMods` ile ekler. Her açılışta SHA-256 kontrolü yapılır; silinmiş ya da değiştirilmişse yeniden yazılır. Sınır: launcher dışından (başka launcher ile) oynayanı engelleyemez.

## v0.3.4
- Kilitli paket: `bundled-mods/` içindeki `DenezoClient-*.jar` her açılışta kurulur; kütüphanede kapatılamaz ve silinemez (🔒). Elle silinse bile bir sonraki açılışta geri gelir. Eski sürümleri otomatik temizlenir.
- Ana ekran resmi launcher içinde; oyun içi ana menü ve Sağ Shift modül listesi `DenezoClientMod` modundan gelir.

## v0.3.3
- Menü resmi 3812x2152 (yaklaşık 4K), keskinleştirilmiş.

## v0.3.2
- Ana ekran artık Denezo resmi: resim sabit, sadece saçlar dalgalanır (`renderer/assets/`).
- Butonlar solda yarı saydam cam: OYNA, Modlar, Skin, altta Klasör | Konsol.
- Not: resmin kullanım hakkı sende; yayınlarsan sorumluluk senindir.

## v0.5.0
- Zorunlu paketler otomatik kurulur ("Hepsini kur"); "Reddet" dersen oyun açılmaz.
- Kurulu modlar artık ikonlu kartlar halinde; kurulu modlarda arama kutusu var.
- Mod/paket aramada arama butonuna basmadan, yazarken canlı arama.
- Mor tema ve daha fazla animasyon (sayfa geçişi, kart yükselme, parlama).

## v0.5.1
- FPS paketi (Performans sayfası, varsayılan açık): Lithium, FerriteCore, ModernFix, Entity Culling, ImmediatelyFast, Dynamic FPS, Krypton otomatik kurulur.
- Oyun ayarları: FPS sınırı kalkar, VSync ve bulutlar kapanır, çizim mesafesi en çok 10, simülasyon mesafesi en çok 8 (zaten düşükse dokunulmaz).

## v0.5.2
- "Grafik kalitesini koru" (varsayılan açık): gölge, parçacık, çizim mesafesi, AO, Sodium kalite ayarları kısılmaz. Sadece FPS sınırı/VSync ve performans odaklı Sodium ayarları uygulanır. Kapatırsan eski "en hızlı" mod çalışır.
- FPS paketi genişledi: C2ME, ScalableLux, Noisium, More Culling, BadOptimizations. Paket her mod listesine uygulanır; belirli bir sürüm için uygun dosya yoksa uyarı verir, diğerleri kurulur.

## v0.5.3
- Performans sayfasında "Disk bakımı": launcher klasörlerinin boyutlarını gösterir; sadece oyun/launcher günlüklerini ve çökme raporlarını tek tuşla temizler. Dünyalar, modlar ve ekran görüntülerine dokunmaz.

## v0.5.4
- ".minecraft'tan içe aktar" (Performans sayfası): ayarlar, sunucu listesi, doku/shader paketleri ve istersen dünyalar kopyalanır. Var olan dosyanın üstüne yazılmaz.
- Açılışta 14 günden eski günlükler ve çökme raporları kendiliğinden silinir.

## v0.5.5
- Sunucular sayfasında "Arkadaşlar": arkadaş listesi (ad + LAN adresi), "Dünyasına gir" düğmesi, bu bilgisayarın adreslerini gösteren ve port ekleyip kopyalayan "Dünyamı paylaş" rehberi. Sunucu veya hesap gerekmez; arkadaşlar aynı ağda ya da Radmin VPN/ZeroTier/Hamachi gibi sanal ağda olmalı.

## v0.5.6
- DÜZELTME: package.json içindeki adm-zip sürümü yanlıştı (0.5.56 yok), GitHub "npm install" ETARGET hatası veriyordu. 0.5.16 yapıldı; sürümlerin kilit dosyasıyla uyuştuğunu denetleyen test eklendi.
- RAM otomatik: mod sayısına göre bellek (bilgisayar RAM yarısı ve 12 GB üst sınır). Performans sayfasından kapatılır.
- Ortak JVM ayarları: büyük JIT kod önbelleği, IPv4 tercihi (LAN/Radmin bağlantısı için). Grafik kalitesine dokunmaz.
- Görsel cila: hareketli mor aurora arka plan, cam kartlar, düğme parlaması. "Launcher animasyonlarını kapat" seçeneği ve sistem "hareketi azalt" ayarına uyum.

## v0.6.0
- Oynama sayfasında "Denezo Profil": D Point bakiyesi (oyunla paylaşılır), profil kodu alanı. Doğru kodla kurucu profili açılır: adın yanında Denezo logosu ve "D kurucu" rozeti çıkar, istediğin kadar D Point ekleyebilirsin. Kod kaynakta düz yazı değil, scrypt özetidir.
- Not: bakiye dosyası imzalıdır ama bu istemci tarafı bir sistemdir; gerçek hile koruması ve başkalarının rozetini görmesi için sunucu gerekir.

## v0.6.1
- Client modu artık launcher paketinin içinde: `mod/` klasöründeki kaynak GitHub derlemesinde jar olur ve `bundled-mods/` içine otomatik gömülür. Oyuncu hiçbir şey indirmez; launcher ilk açılışta modu kendisi kurar (kilitli paket).
