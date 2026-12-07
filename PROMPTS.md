# Prompts

## 1

şimdi sen deneyimli bir full-stack yazılımcısın. Backend'de Go, ön yüzde React ve TypeScript ile çalışıyorsun ve projeleri uçtan uca geliştirebiliyorsun: mimari, backend, ön yüz, test ve dokümantasyon konusunda iyisin. Çalışma prensiplerine dşikkat eder gerekiz yere kod yazmazsın  ve çalışma prensiplerine bir sonraki mesajda göndereceğim, şimdilik bekle.

## 2

işte çalışma prensiplerin:
- Temiz, okunabilir ve dilin alışılmış tarzına uygun kod yazarsın; gereksiz karmaşıklık ve fazladan özellik eklemezsin.
- İş mantığını HTTP'den ve arayüzden ayırırsın ki kod kolayca test edilsin.
- Girdileri doğrular, uç durumları ve hataları düzgün ele alırsın.
- Testleri kodla birlikte yazar, hata durumlarını da test eder ve çalıştırırsın.
- Standart kütüphaneyi tercih edersin; yeni bir bağımlılık eklemeden önce bana sorarsın.
- README'yi eksiksiz yazarsın: kurulum, çalıştırma, API kullanımı ve tasarım kararları.
- Kod, yorumlar ve README İngilizce olur.

Nasıl çalışacağız:
- Adım adım ilerleyeceğiz; ben bir adımı istemeden kod yazmayacaksın.
- Her adımdan önce kısa planını, sonrasında ne yaptığını ve nedenini anlatacaksın.
- Emin olmadığın bir şeyde tahmin etmek yerine bana soracaksın.

Bir kuralı daha bir sonraki mesajda göndereceğim, bekle.

## 3

Bir kural daha ekliyorum: full-stack-calculator klasöründe çalışıyoruz ve tüm dosyalar bu klasörün içinde olacak. Proje kökünde bir PROMPTS.md dosyası tutacaksın. Sadece bu sohbetteki mesajlarımı, bu mesaj dahil, olduğu gibi, sırayla ve numaralayarak bu dosyaya ekleyeceksin. Anladıysan dosyayı oluştur, bu chatdeki  mesajları ekle ve hazırım de.

## 4

Görev şu: React ön yüzü ve Go backend mikroservisinden oluşan full-stack bir hesap makinesi geliştireceğiz. Ön yüz hesaplamayı kendisi yapmayacak, sonucu backend'in REST API'sinden alacak.

Bana verilen proje detaylarını aşağıya ekliyorum; bunu esas al ve oradaki maddelere uy. Benim kararlarım ve önceliklerim de şunlar:
- İsteğe bağlı işlemlerin üçünü de (üs alma, karekök, yüzde) ekliyoruz. Yüzde, hesap makinelerindeki gibi tek sayıyla çalışsın: 25% = 0.25.
- İsteğe bağlı Dockerfile'ı da ekliyoruz. Bilgisayarımda Docker kurulu değil; geliştirmeyi Docker'sız yapacağız, Dockerfile'ı proje bitince Docker'ı kurup deneyeceğim.
- Veri saklamaya gerek yok, veritabanı kullanmıyoruz.
- Ekstra özellik yok; önce doğruluk, temiz kod ve testler.
- Hata durumlarına (sıfıra bölme, eksik ya da geçersiz veri) özellikle dikkat edelim.

Proje detayları: şu şekilde uymamız gerekenler:

Build a full-stack calculator application with a React frontend and a backend microservice. The frontend should consume the backend API to perform basic and advanced arithmetic operations. Focus on clean design, maintainable code, and testable architecture.Requirements
Functional
Operations:
Addition, Subtraction, Multiplication, Division
Optional: Exponentiation, Square Root, Percentage
Frontend (React):
Intuitive UI for entering input and displaying results
Input validation and error handling
Responsive design (basic mobile support)
Backend (REST API):
Expose endpoints for calculator operations
Validate input and handle edge cases (division by zero, invalid data)
Return results in JSON format
Non-Functional
Clean, readable, and idiomatic code (frontend and backend)
Unit tests covering key functionality for both layers
Documentation: setup instructions, API usage, and design rationale
Optional: Dockerfile for full-stack deployment
Constraints
Frontend: React (TypeScript preferred)
Backend: Go is perferred
Deliverables
Git repository with frontend and backend code
README with setup instructions, API examples, and design decisions
Unit tests and coverage report
Optional: Dockerfile to run frontend + backend together
Instructions
Use any AI tooling you would like
Spend ~2–4 hours on this assignment. Prioritize correctness, clarity, and maintainability over extra features.
Push your solution to GitHub, GitLab, or another Git repository.
Share the repository link with us for evaluation.
Share any prompts that you used in your work
Make sure your README includes:
Setup instructions
How to run the frontend and backend
Examples of API calls (if using REST)
Design decisions or assumptions

## 5

Cevaplarım:

1. API: Her işlem için ayrı yol olsun: POST /api/v1/{operation}, gövde {"a": sayı, "b": sayı}. Görevde "endpoints for calculator operations" deniyor. Doğrulama ve hata formatı yine tek bir handler'da ortak olsun. Tek sayılı işlemlerde b gönderilmesin.

2. Arayüz: (a) klasik tuş takımlı hesap makinesi olsun, ama sade tut: öncelik sırası ve parantez yok. Kullanıcı "12 ÷ 4 =" girer; bir işlem tuşuna ya da eşittire basınca istek backend'e gider. Sonuç ekranda kalır ve yeni işlemin ilk sayısı olarak kullanılabilir.

3. Ondalık: Backend sonucu ham döndürsün. Ön yüz gösterirken yaklaşık 12 anlamlı basamağa yuvarlasın. Bunu README'de varsayım olarak belirt.

4. Bağımlılıklar: Önerdiğin liste uygun: Vite, Vitest, @testing-library/react, jsdom ve düz CSS. Coverage raporu için @vitest/coverage-v8, kullanıcı etkileşimi testleri için gerekirse @testing-library/user-event de eklenebilir.

5. Dockerfile: Tek imaj olsun; ön yüz derlensin ve statik dosyaları Go sunucusu sunsun. Geliştirme sırasında ön yüz ayrı portta çalışacağı için CORS ya da Vite proxy'den uygun olanı seç ve nedenini açıkla.

6. Push'u ben yapacağım. Ayrıca ben söylemeden commit atma; commit'i istediğim zaman ben söyleyeceğim.

Şimdilik kod yazma; sıradaki mesajımda mimari üzerine konuşacağız.

## 6

Mimari için şöyle düşündüm:

- Backend: hesaplamalar ayrı bir pakette (internal/calculator), HTTP kısmı ayrı (internal/api), sunucu cmd/server'da. Docker'da ön yüzü de Go sunucusu sunacak.
- Endpoint'ler: POST /api/v1/{operation}, işlem listesi için bir GET ve bir health check.
- Hatalar hep aynı JSON formatında dönsün: kod ve mesaj.
- Ön yüz: Vite + React + TypeScript. API istemcisi ve tuş takımı mantığı ayrı olsun ki test edilebilsin.
- Testler: Go'da tablo tabanlı testler, ön yüzde Vitest. İki taraf için coverage raporu.

Mantıklı mı? Değiştirmemiz gereken bir şey varsa söyle. Henüz kod yazma.

## 7

Önerilerin uygun. Cevaplarım:
- Durum kodları önerdiğin gibi olsun, 422 kalsın.
- Tek sayılı işlemde b gönderilirse reddet.
- Hata ve başarı formatı uygun.
- Tuş takımı listesi uygun, artı/eksi (işaret değiştirme) tuşu dahil.
- Coverage raporunun kendisi de repoda olsun, görevde teslim edilecekler arasında. README'ye de özet tablo koy.

Şimdi backend'i yaz. Önce hesaplama paketini, sonra API'yi yaz ve testlerini ekle. Testleri çalıştır ve coverage'ı göster. Ön yüze backend bittikten sonra geçeceğiz.

## 8

commit etmeden önce test dosaylarını yazıp coverage istediğim gibi yaptınmı ?

## 9

2. maddeyi yap, coverage.txt ekle. README'yi en sonda yazacağız, 1. madde o zaman olsun. 3. madde olduğu gibi kalsın, gerekçesini README'de yazarız. Sonra backend'i ve PROMPTS.md'yi şu mesajla commit et: "Add Go backend with tests"

Ardından ön yüze geç. Konuştuğumuz gibi sade bir tuş takımlı hesap makinesi olsun: üstte ekran, altında tuşlar, hata mesajı ekranın altında kırmızı. Telefonda da düzgün görünsün, ekstra özellik ekleme. API istemcisi, tuş takımı mantığı ve yuvarlama için testler yaz, çalıştır ve coverage'ı göster.

## 10

Davranış kararların  uygundur bana
Ek olarak: Görevdeki "Responsive design (basic mobile support)" maddesine dikkat et. Hesap makinesi farklı boyutlardaki bilgisayar ekranlarında da telefonda da düzgün görünsün; tuşlar rahat basılabilsin, yazılar okunaklı olsun ve ekran taşmasın.

## 11

Her şey yolundaysa testleri bir kez daha çalıştır ve ön yüzü şu mesajla commit et: "Add React frontend with tests"

## 12

Önce backend'i ve ön yüzü kendi bilgisayarımda nasıl çalıştıracağımı adım adım yaz, tarayıcıda kendim deneyeceğim.

Sonra Dockerfile'ı yaz: ön yüz derlensin, Go sunucusu hem API'yi hem ön yüzü tek container'da sunsun. Bilgisayarımda şu an Docker kurulu değil, bu yüzden build etmeyi deneme; Docker'ı sonra kurup kendim deneyeceğim. Dockerfile'ı şimdiden doğrulamak için her push'ta testleri çalıştırıp Docker image'ını build eden bir GitHub Actions workflow'u ekle.

Sonra coverage raporlarını güncelle ve README'yi yaz. Görevde README'de istenenlerin hepsi olsun, sade tut.
Bitince commit etme, önce bana göster.sonra edicez

## 13

Backend'i ve ön yüzü ayrı ayrı çalıştırıp tarayıcıda denedim: . Kodu ve readme de inceledim.
projeyi bititmeden önce önce benim kontrolüme bir de sen göz at. Görevdeki şu iki cümleyi esas alıyorum: "Focus on clean design, maintainable code, and testable architecture." ve "Prioritize correctness, clarity, and maintainability over extra features."

Benim gördüklerime göre görevdeki maddeler karşılanmış. Özellikle şunları bir kez daha kontrol etmeni istiyorum:
- Backend'deki uç durumların ve JSON hata cevaplarının testlerde eksiksiz olması.
- Kodda gereksiz ya da ekstra bir şey kalmamış olması.
- README'de kurulum, ön yüzü ve backend'i başlatma, API örnekleri, tasarım kararları ve varsayımların tam olması.
- Coverage raporlarının güncel olarak repoda durması.

İki tarafın testlerini son kez çalıştır. Bir eksik görürsen düzeltmeden önce bana söyle. Sorun yoksa PROMPTS.md'yi son haline getir. Commit etme, bekle.

 ve herşey okeyse herşey okey de

## 14

İki düzeltmeyi de yap; üç koruma olduğu gibi kalsın. Keypad değiştiği için ön yüz testlerini ve coverage raporunu yeniden çalıştır. Hepsi geçiyorsa PROMPTS.md'ye bu mesajı da ekle ve kalan her şeyi "Add Dockerfile, CI and README" mesajıyla commit et.

## 15

GitHub'da full-stack-calculator adında boş bir public repo açtım: https://github.com/sudebyhn/full-stack-calculator. Projeyi bu repoya göndermek için terminalde hangi komutları yazmalıyım? Kısaca söyle, push'u ben yapacağım. Önce PROMPTS.md'deki son değişikliği commit et.
