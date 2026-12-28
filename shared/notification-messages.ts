import { isolateBidirectionalValue, localizeServiceMessage } from "./service-messages.js";
import { getNotificationCatalogIndex, getNotificationTitle } from "./notification-locale.js";
import { normalizeNotificationLanguage } from "./notification-language.js";

export type MessageKey =
  | "testNotification"
  | "gameReleased"
  | "gameDelayed"
  | "gameDelayedNoDate"
  | "downloadFinished"
  | "importRemotePath"
  | "importLocalPath"
  | "importInterrupted"
  | "downloadRemovedBeforeImport"
  | "downloadAborted"
  | "downloadFailed"
  | "releaseReview"
  | "downloadStarted"
  | "gameAvailable"
  | "contentAvailable"
  | "multipleResults"
  | "updatesAvailable"
  | "packsAvailable"
  | "xrelAvailable"
  | "steamSynced"
  | "importExtractionFailed"
  | "autoDeleteFailed"
  | "errorReportSent"
  | "errorReportFailed"
  | "errorOccurred"
  | "securityFlagged"
  | "unknownError";
export type MessageParams = Record<string, string>;
export const MESSAGES: Record<MessageKey, readonly string[]> = {
  testNotification: [
    "Notificación de prueba de Questarr",
    "来自 Questarr 的测试通知",
    "Questarr की परीक्षण सूचना",
    "Testbenachrichtigung von Questarr",
    "Questarr からのテスト通知",
    "Notification de test de Questarr",
    "Notificação de teste do Questarr",
    "إشعار تجريبي من Questarr",
    "Questarr 테스트 알림",
    "來自 Questarr 的測試通知",
    "Thông báo thử nghiệm từ Questarr",
    "Notifikasi uji dari Questarr",
    "Notifica di prova da Questarr",
    "Testmelding van Questarr",
    "Powiadomienie testowe z Questarr",
    "Notificação de teste do Questarr",
    "Тестовое уведомление от Questarr",
    "Тестове сповіщення від Questarr",
    "Questarr test bildirimi",
    "Zkušební oznámení z aplikace Questarr",
    "Tesztértesítés a Questarrtól",
    "Testavisering från Questarr",
    "Testnotifikation fra Questarr",
    "Testvarsel fra Questarr",
    "Тестово известие от Questarr",
    "اعلان آزمایشی Questarr",
    "הודעת בדיקה מ־Questarr",
    "การแจ้งเตือนทดสอบจาก Questarr",
    "Pemberitahuan ujian daripada Questarr",
    "Questarr থেকে পরীক্ষামূলক বিজ্ঞপ্তি",
    "Questarr-dan sınaq bildirişi",
    "Questarr қолданбасынан сынақ хабарландыруы",
    "Questarr’dan sinov bildirishnomasi",
  ],
  gameReleased: [
    "¡{game} ya se ha lanzado!",
    "{game} 已发行！",
    "{game} जारी हो गया है!",
    "{game} ist erschienen!",
    "{game} が発売されました！",
    "{game} est sorti !",
    "{game} foi lançado!",
    "صدرت لعبة {game}!",
    "{game}이(가) 출시되었습니다!",
    "{game} 已發行！",
    "{game} đã phát hành!",
    "{game} telah dirilis!",
    "{game} è uscito!",
    "{game} is uitgebracht!",
    "Premiera gry {game} już za nami!",
    "{game} já foi lançado!",
    "Игра «{game}» вышла!",
    "Гра «{game}» вийшла!",
    "{game} yayımlandı!",
    "Hra {game} právě vyšla!",
    "Megjelent: {game}!",
    "{game} har släppts!",
    "{game} er udgivet!",
    "{game} er lansert!",
    "{game} вече е на пазара!",
    "{game} منتشر شد!",
    "{game} יצא!",
    "{game} เปิดตัวแล้ว!",
    "{game} telah dilancarkan!",
    "{game} প্রকাশিত হয়েছে!",
    "{game} yayımlandı!",
    "{game} ойыны шықты!",
    "{game} chiqdi!",
  ],
  gameDelayed: [
    "{game} se ha retrasado hasta el {date}.",
    "{game} 已延期至 {date}。",
    "{game} की रिलीज़ {date} तक टल गई है।",
    "{game} wurde auf den {date} verschoben.",
    "{game} の発売日は {date} に延期されました。",
    "La sortie de {game} est reportée au {date}.",
    "{game} foi adiado para {date}.",
    "تأجل إصدار {game} إلى {date}.",
    "{game} 출시가 {date}(으)로 연기되었습니다.",
    "{game} 已延期至 {date}。",
    "{game} đã bị hoãn đến ngày {date}.",
    "{game} ditunda hingga {date}.",
    "L’uscita di {game} è stata rinviata al {date}",
    "{game} is uitgesteld tot {date}",
    "Premiera gry {game} została przesunięta na {date}",
    "O lançamento de {game} foi adiado para {date}",
    "Выход игры «{game}» перенесён на {date}",
    "Вихід гри «{game}» перенесено на {date}",
    "{game} oyununun çıkışı {date} tarihine ertelendi",
    "Vydání hry {game} se odkládá na {date}",
    "A(z) {game} megjelenését elhalasztották. Új dátum: {date}",
    "Lanseringen av {game} har skjutits upp till {date}",
    "Udgivelsen af {game} er udskudt til {date}",
    "{game} er utsatt til {date}",
    "Премиерата на {game} е отложена за {date}",
    "انتشار {game} تا {date} به تعویق افتاد",
    "מועד היציאה של {game} נדחה ל־{date}",
    "{game} เลื่อนวันเปิดตัวเป็น {date}",
    "Pelancaran {game} ditunda ke {date}",
    "{game}-এর প্রকাশ পিছিয়ে {date} করা হয়েছে",
    "{game} oyununun buraxılışı {date} tarixinə təxirə salındı",
    "{game} ойынының шығуы {date} күніне шегерілді",
    "{game} o‘yinining chiqishi {date} sanasiga qoldirildi",
  ],
  gameDelayedNoDate: [
    "{game} se ha retrasado.",
    "{game} 已延期。",
    "{game} की रिलीज़ टल गई है।",
    "{game} wurde verschoben.",
    "{game} の発売が延期されました。",
    "La sortie de {game} a été reportée.",
    "O lançamento de {game} foi adiado.",
    "تأجل إصدار {game}.",
    "{game} 출시가 연기되었습니다.",
    "{game} 已延期。",
    "{game} đã bị hoãn.",
    "{game} ditunda.",
    "L’uscita di {game} è stata rinviata",
    "{game} is uitgesteld",
    "Premiera gry {game} została opóźniona",
    "O lançamento de {game} foi adiado",
    "Выход игры «{game}» отложен",
    "Вихід гри «{game}» відкладено",
    "{game} oyununun çıkışı ertelendi",
    "Vydání hry {game} se odkládá",
    "A(z) {game} megjelenését elhalasztották",
    "Lanseringen av {game} har skjutits upp",
    "Udgivelsen af {game} er udskudt",
    "{game} er utsatt",
    "Премиерата на {game} е отложена",
    "انتشار {game} به تعویق افتاد",
    "מועד היציאה של {game} נדחה",
    "{game} เลื่อนวันเปิดตัว",
    "Pelancaran {game} ditunda",
    "{game}-এর প্রকাশ পিছিয়ে গেছে",
    "{game} oyununun buraxılışı təxirə salındı",
    "{game} ойынының шығуы кейінге қалдырылды",
    "{game} o‘yinining chiqishi kechiktirildi",
  ],
  downloadFinished: [
    "La descarga de {game} ha terminado.",
    "{game} 已下载完成。",
    "{game} का डाउनलोड पूरा हुआ।",
    "Der Download von {game} ist abgeschlossen.",
    "{game} のダウンロードが完了しました。",
    "Le téléchargement de {game} est terminé.",
    "O download de {game} foi concluído.",
    "اكتمل تنزيل {game}.",
    "{game} 다운로드가 완료되었습니다.",
    "{game} 已下載完成。",
    "Đã tải xong {game}.",
    "Unduhan {game} selesai.",
    "Download di {game} completato",
    "Download van {game} voltooid",
    "Zakończono pobieranie gry {game}",
    "A transferência de {game} foi concluída",
    "Загрузка игры «{game}» завершена",
    "Завантаження гри «{game}» завершено",
    "{game} için indirme tamamlandı",
    "Stahování hry {game} bylo dokončeno",
    "Befejeződött a(z) {game} letöltése",
    "Nedladdningen av {game} är klar",
    "Download af {game} er fuldført",
    "{game} er ferdig nedlastet",
    "Изтеглянето на {game} приключи",
    "دانلود {game} کامل شد",
    "ההורדה של {game} הסתיימה",
    "ดาวน์โหลด {game} เสร็จแล้ว",
    "Muat turun {game} selesai",
    "{game}-এর ডাউনলোড শেষ হয়েছে",
    "{game} oyununun endirilməsi tamamlandı",
    "{game} ойыны жүктеліп бітті",
    "{game} yuklab olindi",
  ],
  importRemotePath: [
    "La descarga de {game} terminó, pero no se pudo resolver la ruta del archivo desde el cliente. Revisa Ajustes → Asignaciones de rutas o inicia la importación manualmente.",
    "{game} 已下载完成，但无法从下载客户端解析文件路径。请检查“设置 → 路径映射”，或手动开始导入。",
    "{game} का डाउनलोड पूरा हुआ, लेकिन डाउनलोड क्लाइंट से फ़ाइल पथ नहीं मिला। सेटिंग्स → पथ मैपिंग देखें या आयात मैन्युअल रूप से शुरू करें।",
    "{game} wurde heruntergeladen, aber der Dateipfad konnte nicht vom Download-Client ermittelt werden. Prüfe Einstellungen → Pfadzuordnungen oder starte den Import manuell.",
    "{game} のダウンロードは完了しましたが、ダウンロードクライアントからファイルパスを取得できませんでした。設定 → パスマッピングを確認するか、手動でインポートしてください。",
    "Le téléchargement de {game} est terminé, mais le client n’a pas fourni le chemin du fichier. Vérifiez Paramètres → Correspondances des chemins ou lancez l’importation manuellement.",
    "O download de {game} terminou, mas não foi possível obter o caminho do arquivo no cliente. Confira Configurações → Mapeamentos de caminho ou inicie a importação manualmente.",
    "اكتمل تنزيل {game}، لكن تعذر تحديد مسار الملف من عميل التنزيل. راجع الإعدادات ← تعيينات المسارات أو ابدأ الاستيراد يدويًا.",
    "{game} 다운로드가 완료되었지만 다운로드 클라이언트에서 파일 경로를 확인할 수 없습니다. 설정 → 경로 매핑을 확인하거나 직접 가져오기를 시작하세요.",
    "{game} 已下載完成，但無法從下載用戶端解析檔案路徑。請檢查「設定 → 路徑對應」，或手動開始匯入。",
    "Đã tải xong {game}, nhưng không lấy được đường dẫn tệp từ trình tải xuống. Hãy kiểm tra Cài đặt → Ánh xạ đường dẫn hoặc tự bắt đầu nhập.",
    "Unduhan {game} selesai, tetapi jalur berkas tidak dapat ditemukan dari klien unduhan. Periksa Pengaturan → Pemetaan jalur atau mulai impor secara manual.",
    "Il download di «{game}» è terminato, ma non è stato possibile ricavare il percorso del file dal client di download. Controlla Impostazioni → Mappatura dei percorsi oppure avvia l’importazione manualmente.",
    '"{game}" is gedownload, maar het bestandspad kon niet worden bepaald aan de hand van de gegevens van de downloadclient. Controleer Instellingen → Padkoppelingen of start de import handmatig.',
    "Pobieranie gry „{game}” zakończyło się, ale nie udało się ustalić ścieżki do pliku na podstawie danych z klienta pobierania. Sprawdź Ustawienia → Mapowania ścieżek lub uruchom import ręcznie.",
    'A transferência de "{game}" foi concluída, mas não foi possível determinar o caminho do ficheiro a partir do cliente de transferências. Verifique Definições → Mapeamentos de caminhos ou inicie a importação manualmente.',
    "Игра «{game}» загружена, но не удалось определить путь к файлу по данным клиента загрузки. Проверьте раздел «Настройки → Сопоставление путей» или запустите импорт вручную.",
    "Гру «{game}» завантажено, але не вдалося визначити шлях до файлу за даними клієнта завантажень. Перевірте розділ «Налаштування → Зіставлення шляхів» або запустіть імпорт вручну.",
    '"{game}" indirildi ancak dosya yolu indirme istemcisinden alınan bilgilerle belirlenemedi. Ayarlar → Yol Eşlemeleri bölümünü kontrol edin veya içe aktarmayı elle başlatın.',
    "Stahování hry „{game}“ bylo dokončeno, ale cestu k souboru se nepodařilo zjistit ze stahovacího klienta. Zkontrolujte Nastavení → Mapování cest nebo spusťte import ručně.",
    "A(z) „{game}” letöltése befejeződött, de nem sikerült meghatározni a fájl elérési útját a letöltőkliens adatai alapján. Ellenőrizd a Beállítások → Útvonal-hozzárendelések menüpontot, vagy indítsd el kézzel az importálást.",
    "Nedladdningen av ”{game}” är klar, men det gick inte att hämta filsökvägen från nedladdningsklienten. Kontrollera Inställningar → Sökvägsmappningar eller starta importen manuellt.",
    '"{game}" er downloadet, men filstien kunne ikke findes ud fra oplysningerne fra downloadklienten. Tjek Indstillinger → Stitilknytninger, eller start importen manuelt.',
    "«{game}» er ferdig nedlastet, men Questarr fant ikke filstien fra nedlastingsklienten. Sjekk Innstillinger → Stitilordninger, eller start importen manuelt.",
    "„{game}“ е изтеглена, но пътят до файла не можа да бъде определен по данните от клиента за изтегляне. Проверете Настройки → Съпоставяне на пътища или стартирайте импортирането ръчно.",
    "دانلود «{game}» کامل شد، اما مسیر فایل از طریق برنامهٔ دانلود قابل تشخیص نبود. تنظیمات ← نگاشت مسیرها را بررسی کنید یا ورود به کتابخانه را دستی آغاز کنید.",
    'ההורדה של "{game}" הסתיימה, אבל לא ניתן היה לאתר את נתיב הקובץ לפי המידע מתוכנת ההורדות. יש לבדוק את הגדרות ← מיפוי נתיבים או להפעיל את הייבוא ידנית.',
    'ดาวน์โหลด "{game}" เสร็จแล้ว แต่ไม่สามารถระบุพาธไฟล์จากโปรแกรมดาวน์โหลดได้ ตรวจสอบที่การตั้งค่า → การจับคู่พาธ หรือเริ่มนำเข้าด้วยตนเอง',
    'Muat turun "{game}" selesai, tetapi laluan fail tidak dapat dikenal pasti daripada klien muat turun. Semak Tetapan → Pemetaan laluan atau mulakan import secara manual.',
    '"{game}" ডাউনলোড হয়েছে, কিন্তু ডাউনলোড ক্লায়েন্ট থেকে ফাইলের পাথ নির্ধারণ করা যায়নি। সেটিংস → পাথ ম্যাপিং দেখুন অথবা নিজে ইমপোর্ট শুরু করুন।',
    '"{game}" oyununun endirilməsi tamamlandı, lakin fayl yolunu endirmə proqramından müəyyən etmək mümkün olmadı. Parametrlər → Yol uyğunluqları bölməsini yoxlayın və ya idxalı əl ilə başladın.',
    "«{game}» жүктеліп бітті, бірақ файл жолын жүктеу клиентінен анықтау мүмкін болмады. Баптаулар → Жол сәйкестіктері бөлімін тексеріңіз немесе импортты қолмен бастаңыз.",
    '"{game}" yuklab olindi, lekin yuklab olish dasturi orqali fayl yo‘lini aniqlab bo‘lmadi. Sozlamalar → Yo‘llarni moslash bo‘limini tekshiring yoki importni qo‘lda boshlang.',
  ],
  importLocalPath: [
    "La descarga de {game} terminó, pero no se pudo acceder a la ruta local. Revisa Ajustes → Asignaciones de rutas o inicia la importación manualmente.",
    "{game} 已下载完成，但无法访问本地路径。请检查“设置 → 路径映射”，或手动开始导入。",
    "{game} का डाउनलोड पूरा हुआ, लेकिन स्थानीय पथ तक पहुंच नहीं मिली। सेटिंग्स → पथ मैपिंग देखें या आयात मैन्युअल रूप से शुरू करें।",
    "{game} wurde heruntergeladen, aber der lokale Pfad ist nicht erreichbar. Prüfe Einstellungen → Pfadzuordnungen oder starte den Import manuell.",
    "{game} のダウンロードは完了しましたが、ローカルパスにアクセスできません。設定 → パスマッピングを確認するか、手動でインポートしてください。",
    "Le téléchargement de {game} est terminé, mais le chemin local est inaccessible. Vérifiez Paramètres → Correspondances des chemins ou lancez l’importation manuellement.",
    "O download de {game} terminou, mas não foi possível acessar o caminho local. Confira Configurações → Mapeamentos de caminho ou inicie a importação manualmente.",
    "اكتمل تنزيل {game}، لكن تعذر الوصول إلى المسار المحلي. راجع الإعدادات ← تعيينات المسارات أو ابدأ الاستيراد يدويًا.",
    "{game} 다운로드가 완료되었지만 로컬 경로에 접근할 수 없습니다. 설정 → 경로 매핑을 확인하거나 직접 가져오기를 시작하세요.",
    "{game} 已下載完成，但無法存取本機路徑。請檢查「設定 → 路徑對應」，或手動開始匯入。",
    "Đã tải xong {game}, nhưng không thể truy cập đường dẫn cục bộ. Hãy kiểm tra Cài đặt → Ánh xạ đường dẫn hoặc tự bắt đầu nhập.",
    "Unduhan {game} selesai, tetapi jalur lokal tidak dapat diakses. Periksa Pengaturan → Pemetaan jalur atau mulai impor secara manual.",
    "Il download di «{game}» è terminato, ma non è stato possibile accedere al percorso locale. Controlla Impostazioni → Mappatura dei percorsi oppure avvia l’importazione manualmente.",
    '"{game}" is gedownload, maar het lokale pad is niet toegankelijk. Controleer Instellingen → Padkoppelingen of start de import handmatig.',
    "Pobieranie gry „{game}” zakończyło się, ale nie udało się uzyskać dostępu do jej lokalnej ścieżki. Sprawdź Ustawienia → Mapowania ścieżek lub uruchom import ręcznie.",
    'A transferência de "{game}" foi concluída, mas não foi possível aceder ao caminho local. Verifique Definições → Mapeamentos de caminhos ou inicie a importação manualmente.',
    "Игра «{game}» загружена, но не удалось получить доступ к её локальному пути. Проверьте раздел «Настройки → Сопоставление путей» или запустите импорт вручную.",
    "Гру «{game}» завантажено, але не вдалося отримати доступ до її локального шляху. Перевірте розділ «Налаштування → Зіставлення шляхів» або запустіть імпорт вручну.",
    '"{game}" indirildi ancak yerel dosya yoluna erişilemedi. Ayarlar → Yol Eşlemeleri bölümünü kontrol edin veya içe aktarmayı elle başlatın.',
    "Stahování hry „{game}“ bylo dokončeno, ale její místní cesta není přístupná. Zkontrolujte Nastavení → Mapování cest nebo spusťte import ručně.",
    "A(z) „{game}” letöltése befejeződött, de a helyi elérési út nem hozzáférhető. Ellenőrizd a Beállítások → Útvonal-hozzárendelések menüpontot, vagy indítsd el kézzel az importálást.",
    "Nedladdningen av ”{game}” är klar, men det gick inte att komma åt den lokala sökvägen. Kontrollera Inställningar → Sökvägsmappningar eller starta importen manuellt.",
    '"{game}" er downloadet, men der var ikke adgang til den lokale sti. Tjek Indstillinger → Stitilknytninger, eller start importen manuelt.',
    "«{game}» er ferdig nedlastet, men Questarr fikk ikke tilgang til den lokale filstien. Sjekk Innstillinger → Stitilordninger, eller start importen manuelt.",
    "„{game}“ е изтеглена, но локалният път е недостъпен. Проверете Настройки → Съпоставяне на пътища или стартирайте импортирането ръчно.",
    "دانلود «{game}» کامل شد، اما مسیر محلی آن قابل دسترسی نبود. تنظیمات ← نگاشت مسیرها را بررسی کنید یا ورود به کتابخانه را دستی آغاز کنید.",
    'ההורדה של "{game}" הסתיימה, אבל לא ניתן היה לגשת לנתיב המקומי. יש לבדוק את הגדרות ← מיפוי נתיבים או להפעיל את הייבוא ידנית.',
    'ดาวน์โหลด "{game}" เสร็จแล้ว แต่ไม่สามารถเข้าถึงพาธในเครื่องได้ ตรวจสอบที่การตั้งค่า → การจับคู่พาธ หรือเริ่มนำเข้าด้วยตนเอง',
    'Muat turun "{game}" selesai, tetapi laluan setempatnya tidak dapat diakses. Semak Tetapan → Pemetaan laluan atau mulakan import secara manual.',
    '"{game}" ডাউনলোড হয়েছে, কিন্তু এর লোকাল পাথে প্রবেশ করা যায়নি। সেটিংস → পাথ ম্যাপিং দেখুন অথবা নিজে ইমপোর্ট শুরু করুন।',
    '"{game}" oyununun endirilməsi tamamlandı, lakin onun yerli yoluna giriş mümkün olmadı. Parametrlər → Yol uyğunluqları bölməsini yoxlayın və ya idxalı əl ilə başladın.',
    "«{game}» жүктеліп бітті, бірақ оның жергілікті жолына қол жеткізу мүмкін болмады. Баптаулар → Жол сәйкестіктері бөлімін тексеріңіз немесе импортты қолмен бастаңыз.",
    '"{game}" yuklab olindi, lekin uning mahalliy yo‘liga kirib bo‘lmadi. Sozlamalar → Yo‘llarni moslash bo‘limini tekshiring yoki importni qo‘lda boshlang.',
  ],
  importInterrupted: [
    "Se interrumpió la importación de «{game}». Revisa las importaciones pendientes para volver a ejecutarla.",
    "“{game}” 的导入已中断。请在待处理导入中查看并重试。",
    "{game} का आयात बीच में रुक गया। इसे फिर से चलाने के लिए लंबित आयातों में देखें।",
    "Der Import von „{game}“ wurde unterbrochen. Prüfe die ausstehenden Importe, um ihn erneut zu starten.",
    "「{game}」のインポートが中断されました。再実行するには、保留中のインポートで確認してください。",
    "L’importation de « {game} » a été interrompue. Consultez les importations en attente pour la relancer.",
    "A importação de “{game}” foi interrompida. Confira os itens pendentes para executá-la novamente.",
    "توقف استيراد «{game}». راجعه ضمن عمليات الاستيراد المعلّقة لإعادة تشغيله.",
    "“{game}” 가져오기가 중단되었습니다. 다시 실행하려면 대기 중인 가져오기에서 확인하세요.",
    "「{game}」的匯入已中斷。請在待處理匯入中檢查並重新執行。",
    "Việc nhập “{game}” đã bị gián đoạn. Hãy xem mục nhập đang chờ để chạy lại.",
    "Impor “{game}” terhenti. Periksa di daftar impor tertunda untuk menjalankannya kembali.",
    "L’importazione di «{game}» è stata interrotta. Controllala in Importazioni in sospeso per avviarla di nuovo.",
    'De import van "{game}" is onderbroken. Ga naar Openstaande imports om de import te bekijken en opnieuw te starten.',
    "Import gry „{game}” został przerwany. Otwórz pozycję w sekcji Oczekujące importy, aby ponowić import.",
    'A importação de "{game}" foi interrompida. Consulte-a em Importações pendentes para a voltar a executar.',
    "Импорт игры «{game}» прерван. Проверьте его в разделе «Ожидающие импорты» и запустите снова.",
    "Імпорт гри «{game}» перервано. Щоб запустити його знову, перегляньте запис у розділі «Імпорт у черзі».",
    '"{game}" için içe aktarma işlemi kesintiye uğradı. Yeniden başlatmak için Bekleyen İçe Aktarmalar bölümünde işlemi inceleyin.',
    "Import hry „{game}“ byl přerušen. Zkontrolujte ho v sekci Čekající importy, odkud ho můžete spustit znovu.",
    "A(z) „{game}” importálása megszakadt. Nézd meg a Függőben lévő importálások között, és indítsd újra.",
    "Importen av ”{game}” avbröts. Gå till Väntande importer för att granska och starta om importen.",
    'Importen af "{game}" blev afbrudt. Gennemgå den under Afventende importer for at køre den igen.',
    "Importen av «{game}» ble avbrutt. Gå til Ventende importer for å se over importen og starte den på nytt.",
    "Импортирането на „{game}“ беше прекъснато. Отворете „Чакащи импорти“, за да го стартирате отново.",
    "ورود «{game}» به کتابخانه متوقف شد. برای اجرای دوباره، آن را در بخش «در انتظار ورود» بررسی کنید.",
    'הייבוא של "{game}" הופסק. אפשר לבדוק אותו במסך "ייבואים ממתינים" ולהפעיל אותו מחדש.',
    'การนำเข้า "{game}" หยุดชะงัก ตรวจสอบรายการนี้ในเมนูรอนำเข้าเพื่อเริ่มนำเข้าอีกครั้ง',
    'Import "{game}" terganggu. Semak item ini dalam Import belum selesai untuk mencuba lagi.',
    '"{game}" ইমপোর্ট করার কাজ মাঝপথে থেমে গেছে। আবার ইমপোর্ট করতে অপেক্ষমাণ ইমপোর্ট তালিকায় এটি পর্যালোচনা করুন।',
    '"{game}" oyununun idxalı yarımçıq qaldı. Yenidən başlatmaq üçün Gözləyən idxallar bölməsində onu yoxlayın.',
    "«{game}» ойынының импорты үзіліп қалды. Қайта бастау үшін оны «Күтілудегі импорттар» бөлімінен қарап шығыңыз.",
    '"{game}" importi uzilib qoldi. Uni qayta boshlash uchun Kutilayotgan importlar bo‘limida ko‘rib chiqing.',
  ],
  downloadRemovedBeforeImport: [
    "«{game}» terminó de descargarse, pero el cliente eliminó la descarga antes de que Questarr pudiera importarla. Revísala en las importaciones pendientes y selecciona los archivos descargados.",
    "“{game}” 已下载完成，但下载客户端在 Questarr 导入前删除了该任务。请在待处理导入中查看并选择已下载的文件。",
    "“{game}” डाउनलोड हो गया, लेकिन Questarr के आयात करने से पहले डाउनलोड क्लाइंट ने इसे हटा दिया। लंबित आयातों में इसे देखें और डाउनलोड की गई फ़ाइलें चुनें।",
    "„{game}“ wurde heruntergeladen, aber der Download-Client hat den Eintrag entfernt, bevor Questarr ihn importieren konnte. Prüfe die ausstehenden Importe und wähle die heruntergeladenen Dateien aus.",
    "「{game}」のダウンロードは完了しましたが、Questarrがインポートする前にダウンロードクライアントから削除されました。保留中のインポートで確認し、ダウンロードしたファイルを選択してください。",
    "« {game} » a été téléchargé, mais le client l’a supprimé avant que Questarr puisse l’importer. Consultez les importations en attente et sélectionnez les fichiers téléchargés.",
    "“{game}” terminou de baixar, mas o cliente removeu o download antes que o Questarr pudesse importá-lo. Confira os itens pendentes e selecione os arquivos baixados.",
    "اكتمل تنزيل «{game}»، لكن عميل التنزيل أزاله قبل أن يتمكن Questarr من استيراده. راجعه ضمن عمليات الاستيراد المعلّقة وحدد الملفات التي تم تنزيلها.",
    "“{game}” 다운로드는 완료되었지만 Questarr가 가져오기 전에 다운로드 클라이언트에서 항목을 삭제했습니다. 대기 중인 가져오기에서 확인하고 다운로드한 파일을 선택하세요.",
    "「{game}」已下載完成，但下載用戶端在 Questarr 匯入前將其移除。請在待處理匯入中檢查並選取已下載的檔案。",
    "“{game}” đã tải xong nhưng trình tải đã xóa mục này trước khi Questarr nhập. Hãy xem trong mục nhập đang chờ và chọn các tệp đã tải xuống.",
    "“{game}” selesai diunduh, tetapi klien unduhan menghapusnya sebelum Questarr dapat mengimpornya. Periksa di daftar impor tertunda dan pilih file yang sudah diunduh.",
    "Il download di «{game}» è terminato, ma il client di download lo ha rimosso prima che Questarr potesse importarlo. Controlla la voce in Importazioni in sospeso e seleziona i file scaricati.",
    '"{game}" is gedownload, maar de downloadclient heeft de download verwijderd voordat Questarr die kon importeren. Bekijk de download onder Openstaande imports en selecteer de gedownloade bestanden.',
    "Pobieranie gry „{game}” zakończyło się, ale klient pobierania usunął ją, zanim Questarr zdążył ją zaimportować. Otwórz pozycję w sekcji Oczekujące importy i wybierz pobrane pliki.",
    'A transferência de "{game}" foi concluída, mas o cliente de transferências removeu-a antes de o Questarr a poder importar. Consulte-a em Importações pendentes e selecione os ficheiros transferidos.',
    "Игра «{game}» загружена, но клиент загрузки удалил её до того, как Questarr успел её импортировать. Найдите игру в разделе «Ожидающие импорты» и выберите загруженные файлы.",
    "Гру «{game}» завантажено, але клієнт завантажень видалив її зі списку, перш ніж Questarr встиг її імпортувати. Перегляньте запис у розділі «Імпорт у черзі» й виберіть завантажені файли.",
    '"{game}" indirildi ancak Questarr içe aktaramadan indirme istemcisi öğeyi kaldırdı. Bekleyen İçe Aktarmalar bölümünde işlemi inceleyip indirilen dosyaları seçin.',
    "Stahování hry „{game}“ bylo dokončeno, ale stahovací klient ji odstranil dřív, než ji Questarr stihl importovat. Zkontrolujte ji v sekci Čekající importy a vyberte stažené soubory.",
    "A(z) „{game}” letöltése befejeződött, de a letöltőkliens eltávolította a letöltést, mielőtt a Questarr importálhatta volna. Keresd meg a Függőben lévő importálások között, és válaszd ki a letöltött fájlokat.",
    "Nedladdningen av ”{game}” är klar, men nedladdningsklienten tog bort den innan Questarr hann importera den. Gå till Väntande importer för att granska importen och välja de nedladdade filerna.",
    '"{game}" er downloadet, men downloadklienten fjernede det, før Questarr kunne importere det. Gennemgå importen under Afventende importer, og vælg de downloadede filer.',
    "«{game}» er ferdig nedlastet, men nedlastingsklienten fjernet det før Questarr rakk å importere det. Gå til Ventende importer, se over importen og velg de nedlastede filene.",
    "„{game}“ е изтеглена, но клиентът за изтегляне я премахна, преди Questarr да успее да я импортира. Отворете „Чакащи импорти“ и изберете изтеглените файлове.",
    "دانلود «{game}» کامل شد، اما برنامهٔ دانلود آن را پیش از ورود به کتابخانه در Questarr حذف کرد. آن را در بخش «در انتظار ورود» بررسی کنید و فایل‌های دانلودشده را انتخاب کنید.",
    'ההורדה של "{game}" הסתיימה, אבל תוכנת ההורדות הסירה אותה לפני ש־Questarr הספיק לייבא את המשחק. יש לבדוק את הייבוא במסך "ייבואים ממתינים" ולבחור את הקבצים שהורדו.',
    'ดาวน์โหลด "{game}" เสร็จแล้ว แต่โปรแกรมดาวน์โหลดลบรายการนี้ก่อนที่ Questarr จะนำเข้าได้ ตรวจสอบรายการนี้ในเมนูรอนำเข้า แล้วเลือกไฟล์ที่ดาวน์โหลดไว้',
    'Muat turun "{game}" selesai, tetapi klien muat turun mengalih keluarnya sebelum Questarr sempat mengimportnya. Semak item ini dalam Import belum selesai dan pilih fail yang telah dimuat turun.',
    '"{game}" ডাউনলোড হয়েছে, কিন্তু Questarr ইমপোর্ট করার আগেই ডাউনলোড ক্লায়েন্ট থেকে এটি সরিয়ে ফেলা হয়েছে। অপেক্ষমাণ ইমপোর্ট তালিকায় এটি পর্যালোচনা করে ডাউনলোড করা ফাইলগুলো বেছে নিন।',
    '"{game}" oyununun endirilməsi tamamlandı, lakin Questarr onu idxal etməzdən əvvəl endirmə proqramı onu siyahıdan sildi. Gözləyən idxallar bölməsində onu yoxlayın və endirilmiş faylları seçin.',
    "«{game}» жүктеліп бітті, бірақ Questarr оны импорттап үлгермей тұрып, жүктеу клиенті оны өшіріп тастады. «Күтілудегі импорттар» бөлімінен осы импортты қарап, жүктелген файлдарды таңдаңыз.",
    '"{game}" yuklab olindi, lekin Questarr uni import qilishga ulgurmasidan yuklab olish dasturi uni ro‘yxatdan olib tashladi. Uni Kutilayotgan importlar bo‘limida ko‘rib chiqing va yuklab olingan fayllarni tanlang.',
  ],
  downloadAborted: [
    "Se interrumpió la descarga de {game}: {error}",
    "{game} 的下载已中止：{error}",
    "{game} का डाउनलोड रोक दिया गया: {error}",
    "Der Download von {game} wurde abgebrochen: {error}",
    "{game} のダウンロードが中止されました: {error}",
    "Le téléchargement de {game} a été interrompu : {error}",
    "O download de {game} foi interrompido: {error}",
    "أُوقف تنزيل {game}: {error}",
    "{game} 다운로드가 중단되었습니다: {error}",
    "{game} 的下載已中止：{error}",
    "Đã hủy tải {game}: {error}",
    "Unduhan {game} dibatalkan: {error}",
    "Download di «{game}» interrotto: {error}",
    'Download van "{game}" afgebroken: {error}',
    "Przerwano pobieranie gry „{game}”: {error}",
    'A transferência de "{game}" foi cancelada: {error}',
    "Загрузка игры «{game}» прервана: {error}",
    "Завантаження гри «{game}» перервано: {error}",
    '"{game}" için indirme durduruldu: {error}',
    "Stahování hry „{game}“ bylo přerušeno: {error}",
    "A(z) „{game}” letöltése megszakadt: {error}",
    "Nedladdningen av ”{game}” avbröts: {error}",
    'Download af "{game}" blev afbrudt: {error}',
    "Nedlastingen av «{game}» ble avbrutt: {error}",
    "Изтеглянето на „{game}“ беше прекратено: {error}",
    "دانلود «{game}» متوقف شد: {error}",
    'ההורדה של "{game}" הופסקה: {error}',
    'ยุติการดาวน์โหลด "{game}": {error}',
    'Muat turun "{game}" dihentikan: {error}',
    '"{game}"-এর ডাউনলোড বাতিল হয়েছে: {error}',
    '"{game}" oyununun endirilməsi dayandırıldı: {error}',
    "«{game}» ойынын жүктеу тоқтатылды: {error}",
    '"{game}" o‘yinini yuklab olish bekor qilindi: {error}',
  ],
  downloadFailed: [
    "La descarga de {game} desapareció del cliente antes de terminar y se marcó como fallida. Si terminó, quizá debas importarla manualmente.",
    "{game} 的下载在完成前从下载客户端消失，已标记为失败。如果实际已完成，可能需要手动导入。",
    "{game} का डाउनलोड पूरा होने से पहले क्लाइंट से हट गया और इसे विफल चिह्नित किया गया। यदि डाउनलोड पूरा हो गया था, तो इसे मैन्युअल रूप से आयात करना पड़ सकता है।",
    "Der Download von {game} verschwand vor dem Abschluss aus dem Client und wurde als fehlgeschlagen markiert. Falls er tatsächlich fertig war, musst du ihn möglicherweise manuell importieren.",
    "{game} のダウンロードは完了前にクライアントから消えたため、失敗として記録されました。実際には完了していた場合、手動でインポートしてください。",
    "Le téléchargement de {game} a disparu du client avant la fin et a été marqué comme échoué. S’il est bien terminé, vous devrez peut-être l’importer manuellement.",
    "O download de {game} sumiu do cliente antes de terminar e foi marcado como falha. Se ele tiver sido concluído, talvez seja necessário importá-lo manualmente.",
    "اختفى تنزيل {game} من العميل قبل اكتماله وتم وضع علامة فشل عليه. إذا كان قد اكتمل بالفعل، فقد تحتاج إلى استيراده يدويًا.",
    "{game} 다운로드가 완료되기 전에 클라이언트에서 사라져 실패로 표시되었습니다. 실제로 완료되었다면 직접 가져와야 할 수 있습니다.",
    "{game} 的下載在完成前從下載用戶端消失，已標示為失敗。如果實際已完成，可能需要手動匯入。",
    "Tải xuống {game} biến mất khỏi trình tải trước khi hoàn tất và đã được đánh dấu thất bại. Nếu thực tế đã tải xong, bạn có thể cần tự nhập trò chơi.",
    "Unduhan {game} menghilang dari klien sebelum selesai dan ditandai gagal. Jika sebenarnya sudah selesai, Anda mungkin perlu mengimpornya secara manual.",
    "Il download di «{game}» è scomparso dal client di download prima di concludersi ed è stato contrassegnato come non riuscito. Se in realtà è terminato, potrebbe essere necessario importarlo manualmente.",
    'De download van "{game}" is vóór voltooiing uit de downloadclient verdwenen en als mislukt gemarkeerd. Als de download toch is voltooid, moet je die mogelijk handmatig importeren.',
    "Zadanie pobierania gry „{game}” zniknęło z klienta przed zakończeniem i zostało oznaczone jako nieudane. Jeśli pobieranie jednak się zakończyło, może być konieczny ręczny import.",
    'A transferência de "{game}" desapareceu do cliente de transferências antes de terminar e foi assinalada como falhada. Se tiver sido concluída, poderá ter de a importar manualmente.',
    "Загрузка игры «{game}» исчезла из клиента до завершения и помечена как неудачная. Если загрузка всё же завершилась, возможно, игру придётся импортировать вручную.",
    "Завантаження гри «{game}» зникло зі списку клієнта до завершення, тож його позначено як невдале. Якщо завантаження все ж завершилося, можливо, гру доведеться імпортувати вручну.",
    '"{game}" için indirme, tamamlanmadan istemciden kayboldu ve başarısız olarak işaretlendi. İndirme aslında tamamlandıysa dosyaları elle içe aktarmanız gerekebilir.',
    "Stahování hry „{game}“ zmizelo ze stahovacího klienta ještě před dokončením a bylo označeno jako neúspěšné. Pokud se hra přesto stáhla, možná ji budete muset importovat ručně.",
    "A(z) „{game}” letöltése eltűnt a letöltőkliensből, mielőtt befejeződött volna, ezért sikertelenként lett megjelölve. Ha mégis befejeződött, lehet, hogy kézzel kell importálnod.",
    "Nedladdningen av ”{game}” försvann från nedladdningsklienten innan den var klar och har markerats som misslyckad. Om den ändå slutfördes kan du behöva importera den manuellt.",
    'Downloaden af "{game}" forsvandt fra downloadklienten, før den var færdig, og er markeret som mislykket. Hvis den alligevel blev fuldført, skal du muligvis importere spillet manuelt.',
    "Nedlastingen av «{game}» forsvant fra nedlastingsklienten før den var ferdig, og er merket som mislykket. Hvis nedlastingen likevel ble fullført, må du kanskje importere spillet manuelt.",
    "Изтеглянето на „{game}“ изчезна от клиента, преди да приключи, и е отбелязано като неуспешно. Ако изтеглянето все пак е приключило, може да се наложи да импортирате играта ръчно.",
    "دانلود «{game}» پیش از تکمیل از برنامهٔ دانلود ناپدید شد و ناموفق علامت‌گذاری شد. اگر دانلود کامل شده، شاید لازم باشد آن را دستی به کتابخانه اضافه کنید.",
    'ההורדה של "{game}" נעלמה מתוכנת ההורדות לפני שהסתיימה וסומנה ככזו שנכשלה. אם ההורדה בכל זאת הסתיימה, ייתכן שיהיה צורך לייבא את המשחק ידנית.',
    'รายการดาวน์โหลด "{game}" หายไปจากโปรแกรมดาวน์โหลดก่อนจะเสร็จ และถูกทำเครื่องหมายว่าล้มเหลว หากดาวน์โหลดเสร็จแล้วจริง ๆ คุณอาจต้องนำเข้าด้วยตนเอง',
    'Muat turun "{game}" hilang daripada klien muat turun sebelum selesai dan telah ditandakan sebagai gagal. Jika muat turun sebenarnya sudah selesai, anda mungkin perlu mengimportnya secara manual.',
    '"{game}"-এর ডাউনলোড শেষ হওয়ার আগেই ডাউনলোড ক্লায়েন্ট থেকে উধাও হয়ে গেছে, তাই সেটিকে ব্যর্থ হিসেবে চিহ্নিত করা হয়েছে। ডাউনলোড আসলে শেষ হয়ে থাকলে আপনাকে নিজে ইমপোর্ট করতে হতে পারে।',
    '"{game}" oyununun endirilməsi tamamlanmadan endirmə proqramından yoxa çıxdı və uğursuz kimi qeyd edildi. Endirmə əslində tamamlanıbsa, oyunu əl ilə idxal etməli ola bilərsiniz.',
    "«{game}» ойынының жүктемесі аяқталмай тұрып жүктеу клиентінен жоғалып кетті және сәтсіз деп белгіленді. Ойын толық жүктелген болса, оны қолмен импорттау қажет болуы мүмкін.",
    '"{game}" o‘yinining yuklamasi tugamasidan yuklab olish dasturi ro‘yxatidan yo‘qoldi va muvaffaqiyatsiz deb belgilandi. Agar yuklab olish aslida tugagan bo‘lsa, uni qo‘lda import qilishga to‘g‘ri kelishi mumkin.',
  ],
  releaseReview: [
    "{game}: {reason}. Revísalo y elige una opción.",
    "{game}：{reason}。请检查并选择。",
    "{game}: {reason}। कृपया समीक्षा करके चुनें।",
    "{game}: {reason}. Bitte prüfen und auswählen.",
    "{game}: {reason}。内容を確認して選択してください。",
    "{game} : {reason}. Vérifiez et choisissez.",
    "{game}: {reason}. Revise e escolha.",
    "{game}: {reason}. يُرجى المراجعة والاختيار.",
    "{game}: {reason}. 검토한 뒤 선택하세요.",
    "{game}：{reason}。請檢查並選擇。",
    "{game}: {reason}. Hãy xem xét và chọn.",
    "{game}: {reason}. Tinjau dan pilih.",
    "{game}: {reason}. Controlla e fai una scelta.",
    "{game}: {reason}. Bekijk de opties en maak een keuze.",
    "{game}: {reason}. Sprawdź dostępne opcje i wybierz jedną z nich.",
    "{game}: {reason}. Reveja as opções e faça a sua escolha.",
    "{game}: {reason}. Просмотрите варианты и выберите подходящий.",
    "{game}: {reason}. Перегляньте й виберіть потрібний варіант.",
    "{game}: {reason}. Lütfen inceleyip bir seçim yapın.",
    "{game}: {reason}. Zkontrolujte možnosti a vyberte.",
    "{game}: {reason}. Nézd át a lehetőségeket, és válassz.",
    "{game}: {reason}. Granska alternativen och välj.",
    "{game}: {reason}. Gennemgå mulighederne, og vælg.",
    "{game}: {reason}. Se over alternativene og velg.",
    "{game}: {reason}. Прегледайте и направете избор.",
    "{game}: {reason}. لطفاً بررسی و انتخاب کنید.",
    "{game}: {reason}. יש לבדוק את האפשרויות ולבחור.",
    "{game}: {reason} โปรดตรวจสอบและเลือก",
    "{game}: {reason}. Sila semak dan buat pilihan.",
    "{game}: {reason}। দেখে বেছে নিন।",
    "{game}: {reason}. Nəzərdən keçirin və seçim edin.",
    "{game}: {reason}. Қарап шығып, таңдаңыз.",
    "{game}: {reason}. Ko‘rib chiqing va tanlang.",
  ],
  downloadStarted: [
    "Se inició la descarga de {release} mediante {method}.",
    "已通过 {method} 开始下载 {release}。",
    "{method} के माध्यम से {release} का डाउनलोड शुरू हुआ।",
    "Der Download von {release} über {method} wurde gestartet.",
    "{method} で {release} のダウンロードを開始しました。",
    "Téléchargement de {release} lancé via {method}.",
    "O download de {release} foi iniciado via {method}.",
    "بدأ تنزيل {release} عبر {method}.",
    "{method}(으)로 {release} 다운로드를 시작했습니다.",
    "已透過 {method} 開始下載 {release}。",
    "Đã bắt đầu tải {release} qua {method}.",
    "Unduhan {release} dimulai melalui {method}.",
    "Download di {release} avviato tramite {method}",
    "Download van {release} gestart via {method}",
    "Rozpoczęto pobieranie wydania {release} przez {method}",
    "A transferência de {release} foi iniciada via {method}",
    "Началась загрузка «{release}» через {method}",
    "Розпочато завантаження {release} через {method}",
    "{release} sürümü {method} üzerinden indirilmeye başlandı",
    "Zahájeno stahování verze {release} prostřednictvím {method}",
    "Elindult a letöltés: {release} (módszer: {method})",
    "Nedladdningen av {release} startades via {method}",
    "Download af {release} er startet via {method}",
    "Nedlasting av {release} via {method} er startet",
    "Започна изтеглянето на {release} чрез {method}",
    "دانلود {release} از طریق {method} آغاز شد",
    "ההורדה של {release} דרך {method} החלה",
    "เริ่มดาวน์โหลด {release} ผ่าน {method} แล้ว",
    "Muat turun {release} melalui {method} telah bermula",
    "{method} দিয়ে {release} ডাউনলোড শুরু হয়েছে",
    "{release} buraxılışının endirilməsi {method} vasitəsilə başladı",
    "{release} нұсқасын {method} арқылы жүктеу басталды",
    "{release} versiyasini {method} orqali yuklab olish boshlandi",
  ],
  gameAvailable: [
    "{game} ya está disponible para descargar.",
    "{game} 现已可以下载。",
    "{game} अब डाउनलोड के लिए उपलब्ध है।",
    "{game} ist jetzt zum Download verfügbar.",
    "{game} がダウンロード可能になりました。",
    "{game} est maintenant disponible au téléchargement.",
    "{game} já está disponível para download.",
    "أصبحت {game} متاحة للتنزيل الآن.",
    "{game}을(를) 이제 다운로드할 수 있습니다.",
    "{game} 現在可以下載。",
    "{game} hiện đã có thể tải xuống.",
    "{game} kini tersedia untuk diunduh.",
    "{game} è ora disponibile per il download",
    "{game} kan nu worden gedownload",
    "Gra {game} jest już dostępna do pobrania",
    "{game} já está disponível para transferência",
    "Игра «{game}» теперь доступна для загрузки",
    "Гра «{game}» доступна для завантаження",
    "{game} artık indirilebilir",
    "Hra {game} je nyní k dispozici ke stažení",
    "Már letölthető: {game}",
    "{game} finns nu att ladda ner",
    "{game} kan nu downloades",
    "{game} kan nå lastes ned",
    "{game} вече е достъпна за изтегляне",
    "{game} اکنون برای دانلود در دسترس است",
    "{game} זמין כעת להורדה",
    "{game} พร้อมให้ดาวน์โหลดแล้ว",
    "{game} kini tersedia untuk dimuat turun",
    "{game} এখন ডাউনলোড করা যাবে",
    "{game} artıq endirilə bilər",
    "{game} ойынын енді жүктеп алуға болады",
    "{game} endi yuklab olish uchun mavjud",
  ],
  contentAvailable: [
    "{content} está disponible para {game}. Revísalo y elige.",
    "有可供 {game} 使用的 {content}。请查看并选择。",
    "{game} के लिए {content} उपलब्ध है। समीक्षा करके चुनें।",
    "{content} ist für {game} verfügbar. Bitte prüfen und auswählen.",
    "{game} 向けの「{content}」が利用可能です。確認して選択してください。",
    "{content} est disponible pour {game}. Vérifiez et choisissez.",
    "{content} está disponível para {game}. Revise e escolha.",
    "{content} متاح لـ{game}. راجع التفاصيل واختر.",
    "{game}에서 이용할 수 있는 {content}이(가) 있습니다. 검토한 뒤 선택하세요.",
    "有供 {game} 使用的 {content}。請查看並選擇。",
    "Đã có {content} cho {game}. Hãy xem và chọn.",
    "{content} tersedia untuk {game}. Tinjau dan pilih.",
    "Contenuto disponibile per {game}: {content}. Controlla e fai una scelta.",
    "Voor {game} is {content} beschikbaar. Bekijk de opties en maak een keuze.",
    "Dla gry {game} dostępna jest zawartość: {content}. Sprawdź dostępne opcje i wybierz jedną z nich.",
    "Há conteúdo disponível para {game}: {content}. Reveja as opções e faça a sua escolha.",
    "Для игры «{game}» доступно: {content}. Просмотрите варианты и выберите подходящий.",
    "Для гри «{game}» доступний такий вміст: {content}. Перегляньте й виберіть потрібний варіант.",
    "{game} için {content} mevcut. İnceleyip bir seçim yapın.",
    "Pro hru {game} je k dispozici tento obsah: {content}. Zkontrolujte možnosti a vyberte.",
    "Elérhető tartalom ehhez a játékhoz: {game} – {content}. Nézd át a lehetőségeket, és válassz.",
    "{content} finns tillgängligt för {game}. Granska alternativen och välj.",
    "{content} er tilgængeligt til {game}. Gennemgå mulighederne, og vælg.",
    "{content} er tilgjengelig for {game}. Se over alternativene og velg.",
    "За {game} е налично следното съдържание: {content}. Прегледайте и направете избор.",
    "{content} برای {game} در دسترس است. بررسی و انتخاب کنید.",
    "{content} זמין עבור {game}. יש לבדוק את האפשרויות ולבחור.",
    "{content} สำหรับ {game} พร้อมให้ดาวน์โหลดแล้ว ตรวจสอบและเลือก",
    "{content} tersedia untuk {game}. Semak dan buat pilihan.",
    "{game}-এর জন্য {content} পাওয়া যাচ্ছে। দেখে বেছে নিন।",
    "{game} üçün {content} mövcuddur. Nəzərdən keçirin və seçim edin.",
    "{game} ойыны үшін {content} қолжетімді. Қарап шығып, таңдаңыз.",
    "{game} uchun {content} mavjud. Ko‘rib chiqing va tanlang.",
  ],
  multipleResults: [
    "Se encontraron {count} resultados para {game}. Revísalos y elige una opción.",
    "找到 {game} 的 {count} 个结果。请检查并选择。",
    "{game} के {count} परिणाम मिले। कृपया समीक्षा करके चुनें।",
    "{count} Ergebnisse für {game} gefunden. Bitte prüfen und auswählen.",
    "{game} の検索結果が {count} 件見つかりました。確認して選択してください。",
    "{count} résultats trouvés pour {game}. Vérifiez et choisissez.",
    "Foram encontrados {count} resultados para {game}. Revise e escolha.",
    "عُثر على {count} نتائج لـ {game}. يُرجى المراجعة والاختيار.",
    "{game} 검색 결과 {count}개를 찾았습니다. 검토한 뒤 선택하세요.",
    "找到 {game} 的 {count} 個結果。請檢查並選擇。",
    "Tìm thấy {count} kết quả cho {game}. Hãy xem xét và chọn.",
    "Ditemukan {count} hasil untuk {game}. Tinjau dan pilih.",
    "Risultati trovati per {game}: {count}. Esaminali e scegli.",
    "Aantal resultaten voor {game}: {count}. Bekijk de resultaten en maak een keuze.",
    "Liczba wyników dla gry {game}: {count}. Przejrzyj wyniki i wybierz jeden z nich.",
    "Resultados encontrados para {game}: {count}. Reveja as opções e faça a sua escolha.",
    "Результаты поиска для игры «{game}»: {count}. Просмотрите варианты и выберите подходящий.",
    "Кількість результатів для гри «{game}»: {count}. Перегляньте й виберіть потрібний варіант.",
    "{game} için {count} sonuç bulundu. Lütfen inceleyip bir seçim yapın.",
    "Počet výsledků pro hru {game}: {count}. Projděte si je a vyberte.",
    "{count} találat ehhez a játékhoz: {game}. Nézd át őket, és válassz.",
    "Antal sökresultat för {game}: {count}. Granska alternativen och välj.",
    "Antal resultater for {game}: {count}. Gennemgå resultaterne, og vælg.",
    "Søket etter {game} ga {count} treff. Se over treffene og velg.",
    "Брой намерени резултати за {game}: {count}. Прегледайте ги и направете избор.",
    "برای {game}، {count} نتیجه پیدا شد. لطفاً بررسی و انتخاب کنید.",
    "מספר התוצאות שנמצאו עבור {game}: {count}. יש לבדוק את האפשרויות ולבחור.",
    "พบ {count} ผลลัพธ์สำหรับ {game} โปรดตรวจสอบและเลือก",
    "{count} hasil carian ditemui untuk {game}. Sila semak dan buat pilihan.",
    "{game}-এর জন্য {count}টি ফলাফল পাওয়া গেছে। দেখে বেছে নিন।",
    "{game} üçün {count} nəticə tapıldı. Nəzərdən keçirin və seçim edin.",
    "{game} ойыны бойынша {count} нәтиже табылды. Қарап шығып, таңдаңыз.",
    "{game} uchun {count} ta natija topildi. Ko‘rib chiqing va tanlang.",
  ],
  updatesAvailable: [
    "Se encontraron {count} actualizaciones para {game}.",
    "找到 {game} 的 {count} 个更新。",
    "{game} के {count} अपडेट मिले।",
    "{count} Updates für {game} gefunden.",
    "{game} のアップデートが {count} 件見つかりました。",
    "{count} mises à jour trouvées pour {game}.",
    "Foram encontradas {count} atualizações para {game}.",
    "عُثر على {count} تحديثات لـ {game}.",
    "{game} 업데이트 {count}개를 찾았습니다.",
    "找到 {game} 的 {count} 個更新。",
    "Tìm thấy {count} bản cập nhật cho {game}.",
    "Ditemukan {count} pembaruan untuk {game}.",
    "Aggiornamenti trovati per {game}: {count}",
    "Aantal gevonden updates voor {game}: {count}",
    "Liczba aktualizacji znalezionych dla gry {game}: {count}",
    "Atualizações encontradas para {game}: {count}",
    "Найдено обновлений для игры «{game}»: {count}",
    "Знайдено оновлень для гри «{game}»: {count}",
    "{game} için {count} güncelleme bulundu",
    "Počet nalezených aktualizací pro hru {game}: {count}",
    "{count} frissítés található ehhez a játékhoz: {game}",
    "Antal uppdateringar som hittades för {game}: {count}",
    "Antal fundne opdateringer til {game}: {count}",
    "Antall tilgjengelige oppdateringer for {game}: {count}",
    "Брой намерени актуализации за {game}: {count}",
    "برای {game}، {count} به‌روزرسانی پیدا شد",
    "מספר העדכונים שנמצאו עבור {game}: {count}",
    "พบอัปเดต {count} รายการสำหรับ {game}",
    "{count} kemas kini ditemui untuk {game}",
    "{game}-এর জন্য {count}টি আপডেট পাওয়া গেছে",
    "{game} üçün {count} yeniləmə tapıldı",
    "{game} ойыны үшін {count} жаңарту табылды",
    "{game} uchun {count} ta yangilanish topildi",
  ],
  packsAvailable: [
    "Se encontraron {count} paquetes o complementos para {game}.",
    "找到 {game} 的 {count} 个内容包或附加内容。",
    "{game} के {count} पैक या ऐड-ऑन मिले।",
    "{count} Pakete oder Add-ons für {game} gefunden.",
    "{game} のパックまたは追加コンテンツが {count} 件見つかりました。",
    "{count} packs ou extensions trouvés pour {game}.",
    "Foram encontrados {count} pacotes ou complementos para {game}.",
    "عُثر على {count} حزم أو إضافات لـ {game}.",
    "{game} 팩 또는 추가 콘텐츠 {count}개를 찾았습니다.",
    "找到 {game} 的 {count} 個內容包或附加內容。",
    "Tìm thấy {count} gói hoặc tiện ích bổ sung cho {game}.",
    "Ditemukan {count} paket atau add-on untuk {game}.",
    "Risultati per pacchetti e contenuti aggiuntivi di {game}: {count}",
    "Aantal resultaten voor pakketten en add-ons voor {game}: {count}",
    "Liczba wyników wyszukiwania pakietów i dodatków do gry {game}: {count}",
    "Resultados de pacotes ou extras para {game}: {count}",
    "Результаты поиска наборов и дополнений для игры «{game}»: {count}",
    "Знайдено результатів пошуку наборів і доповнень для гри «{game}»: {count}",
    "{game} için paket veya eklenti aramasında {count} sonuç bulundu",
    "Počet nalezených výsledků pro balíčky a doplňky ke hře {game}: {count}",
    "{count} csomag- vagy kiegészítőtalálat ehhez a játékhoz: {game}",
    "Antal träffar på paket eller tillägg för {game}: {count}",
    "Antal fundne pakker og tilføjelser til {game}: {count}",
    "Antall treff på pakker eller tillegg til {game}: {count}",
    "Брой намерени резултати за пакети или добавки за {game}: {count}",
    "برای {game}، {count} نتیجه در دستهٔ بسته‌ها و افزونه‌ها پیدا شد",
    "מספר התוצאות שנמצאו עבור חבילות ותוספים ל־{game}: {count}",
    "พบแพ็กหรือส่วนเสริม {count} รายการสำหรับ {game}",
    "{count} hasil carian untuk pek atau kandungan tambahan ditemui bagi {game}",
    "{game}-এর জন্য প্যাক বা অ্যাড-অনের {count}টি ফলাফল পাওয়া গেছে",
    "{game} üçün paket və əlavələr üzrə {count} nəticə tapıldı",
    "{game} ойыны бойынша жинақтар мен қондырмаларға қатысты {count} нәтиже табылды",
    "{game} uchun to‘plam yoki qo‘shimchalarga oid {count} ta natija topildi",
  ],
  xrelAvailable: [
    "{game} aparece en xREL.to: {release}",
    "{game} 已列在 xREL.to：{release}",
    "{game} xREL.to पर सूचीबद्ध है: {release}",
    "{game} ist auf xREL.to gelistet: {release}",
    "{game} が xREL.to に掲載されています: {release}",
    "{game} est répertorié sur xREL.to : {release}",
    "{game} está listado no xREL.to: {release}",
    "{game} مُدرجة على xREL.to: {release}",
    "{game}이(가) xREL.to에 등록되었습니다: {release}",
    "{game} 已列在 xREL.to：{release}",
    "{game} được liệt kê trên xREL.to: {release}",
    "{game} tercantum di xREL.to: {release}",
    "{game} è presente su xREL.to: {release}",
    "{game} staat op xREL.to: {release}",
    "Gra {game} jest w katalogu xREL.to: {release}",
    "{game} consta da lista do xREL.to: {release}",
    "Игра «{game}» появилась в списке на xREL.to: {release}",
    "Гра «{game}» з’явилася на xREL.to: {release}",
    "{game} xREL.to'da listeleniyor: {release}",
    "Hra {game} je uvedena na xREL.to: {release}",
    "A(z) {game} szerepel az xREL.to oldalán: {release}",
    "{game} finns listat på xREL.to: {release}",
    "{game} er registreret på xREL.to: {release}",
    "{game} er oppført på xREL.to: {release}",
    "{game} фигурира в xREL.to: {release}",
    "{game} در xREL.to فهرست شده است: {release}",
    "{game} מופיע ב־xREL.to: {release}",
    "พบ {game} บน xREL.to: {release}",
    "{game} disenaraikan di xREL.to: {release}",
    "{game} xREL.to-তে তালিকাভুক্ত হয়েছে: {release}",
    "{game} xREL.to saytında qeyd olunub: {release}",
    "{game} ойыны xREL.to тізімінде бар: {release}",
    "{game} xREL.to ro‘yxatida bor: {release}",
  ],
  steamSynced: [
    "Se añadieron correctamente {count} juegos de tu lista de deseos de Steam.",
    "已从 Steam 愿望单成功添加 {count} 款游戏。",
    "आपकी Steam विशलिस्ट से {count} गेम सफलतापूर्वक जोड़े गए।",
    "{count} Spiele wurden erfolgreich von deiner Steam-Wunschliste hinzugefügt.",
    "Steamのウィッシュリストから{count}本のゲームを追加しました。",
    "{count} jeux ont été ajoutés depuis votre liste de souhaits Steam.",
    "{count} jogos foram adicionados à sua lista a partir da lista de desejos da Steam.",
    "تمت إضافة {count} لعبة من قائمة أمنيات Steam بنجاح.",
    "Steam 위시리스트에서 게임 {count}개를 추가했습니다.",
    "已從 Steam 願望清單成功新增 {count} 款遊戲。",
    "Đã thêm thành công {count} trò chơi từ danh sách mong muốn Steam.",
    "Berhasil menambahkan {count} game dari wishlist Steam Anda.",
    "Aggiunta completata: {count} giochi dalla tua lista dei desideri di Steam.",
    "Er zijn {count} games uit je Steam-verlanglijst toegevoegd.",
    "Z listy życzeń Steam dodano gry: {count}.",
    "Foram adicionados com êxito {count} jogos da sua lista de desejos da Steam.",
    "Игры из вашего списка желаемого в Steam успешно добавлены: {count}.",
    "Ігри з вашого списку бажаного в Steam успішно додано: {count}.",
    "Steam istek listenizden {count} oyun başarıyla eklendi.",
    "Počet úspěšně přidaných her ze seznamu přání ve službě Steam: {count}.",
    "Sikerült hozzáadni {count} játékot a Steam-kívánságlistádról.",
    "{count} spel från din önskelista på Steam har lagts till.",
    "{count} spil fra din Steam-ønskeliste blev tilføjet.",
    "Spill lagt til fra ønskelisten din på Steam: {count}.",
    "Успешно добавени игри от списъка ви с желания в Steam: {count}.",
    "{count} بازی از فهرست علاقه‌مندی‌های Steam شما با موفقیت اضافه شد.",
    "נוספו בהצלחה משחקים מרשימת המשאלות שלך ב־Steam ({count}).",
    "เพิ่มเกม {count} เกมจากรายการสิ่งที่อยากได้บน Steam ของคุณเรียบร้อยแล้ว",
    "{count} permainan daripada Senarai Hajat Steam anda berjaya ditambahkan.",
    "আপনার Steam পছন্দের তালিকা থেকে {count}টি গেম যোগ করা হয়েছে।",
    "Steam istək siyahınızdan {count} oyun uğurla əlavə edildi.",
    "Steam қалаулар тізіміңізден {count} ойын сәтті қосылды.",
    "Steam istaklar ro‘yxatingizdan {count} ta o‘yin qo‘shildi.",
  ],
  importExtractionFailed: [
    "{game} se movió a tu biblioteca, pero no se pudo extraer el archivo: {error}. El archivo está en {path}. Extráelo o elimínalo manualmente para terminar la importación.",
    "{game} 已移入媒体库，但解压文件失败：{error}。压缩包位于 {path}。请手动解压或删除它以完成导入。",
    "{game} को लाइब्रेरी में ले जाया गया, लेकिन संग्रह निकालना विफल रहा: {error}। संग्रह {path} पर है। आयात पूरा करने के लिए इसे मैन्युअल रूप से निकालें या हटाएं।",
    "{game} wurde in die Bibliothek verschoben, aber das Archiv konnte nicht entpackt werden: {error}. Das Archiv liegt unter {path}. Entpacke oder lösche es manuell, um den Import abzuschließen.",
    "{game} はライブラリに移動しましたが、アーカイブを展開できませんでした: {error}。アーカイブは {path} にあります。インポートを完了するには手動で展開するか削除してください。",
    "{game} a été déplacé dans votre bibliothèque, mais l’archive n’a pas pu être extraite : {error}. Elle se trouve ici : {path}. Extrayez-la ou supprimez-la manuellement pour terminer l’importation.",
    "{game} foi movido para a biblioteca, mas não foi possível extrair o arquivo: {error}. O arquivo está em {path}. Extraia ou exclua manualmente para concluir a importação.",
    "نُقلت {game} إلى مكتبتك، لكن تعذر فك الأرشيف: {error}. الأرشيف موجود في {path}. فكّه أو احذفه يدويًا لإكمال الاستيراد.",
    "{game}을(를) 라이브러리로 옮겼지만 압축 파일을 풀지 못했습니다: {error}. 압축 파일은 {path}에 있습니다. 가져오기를 마치려면 직접 압축을 풀거나 삭제하세요.",
    "{game} 已移至媒體庫，但解壓檔案失敗：{error}。壓縮檔位於 {path}。請手動解壓或刪除，以完成匯入。",
    "Đã chuyển {game} vào thư viện nhưng không thể giải nén kho lưu trữ: {error}. Tệp nằm tại {path}. Hãy tự giải nén hoặc xóa để hoàn tất việc nhập.",
    "{game} dipindahkan ke pustaka, tetapi arsip gagal diekstrak: {error}. Arsip berada di {path}. Ekstrak atau hapus secara manual untuk menyelesaikan impor.",
    "«{game}» è stato spostato nella tua libreria, ma non è stato possibile estrarre l’archivio: {error}. L’archivio è rimasto in {path}. Per completare l’importazione, estrailo o eliminalo manualmente.",
    '"{game}" is naar je bibliotheek verplaatst, maar het uitpakken van het archief is mislukt: {error}. Het archief staat nog op {path}. Pak het handmatig uit of verwijder het handmatig om de import af te ronden.',
    "Grę „{game}” przeniesiono do biblioteki, ale nie udało się rozpakować archiwum: {error}. Archiwum pozostało w lokalizacji {path} — rozpakuj je lub usuń ręcznie, aby zakończyć import.",
    '"{game}" foi movido para a sua biblioteca, mas não foi possível extrair o arquivo: {error}. O arquivo ficou em {path} — extraia-o ou elimine-o manualmente para concluir a importação.',
    "Игра «{game}» перемещена в вашу библиотеку, но распаковать архив не удалось: {error}. Архив остался по пути {path}. Чтобы завершить импорт, распакуйте или удалите его вручную.",
    "Гру «{game}» переміщено до вашої бібліотеки, але не вдалося розпакувати архів: {error}. Архів залишився за шляхом {path}. Щоб завершити імпорт, розпакуйте або видаліть його вручну.",
    '"{game}" kitaplığınıza taşındı ancak arşiv açılamadı: {error}. Arşiv {path} konumunda duruyor. İçe aktarmayı tamamlamak için arşivi elle açın veya silin.',
    "Hra „{game}“ byla přesunuta do knihovny, ale archiv se nepodařilo rozbalit: {error}. Archiv zůstal v umístění {path}. Import dokončíte jeho ručním rozbalením nebo smazáním.",
    "A(z) „{game}” átkerült a könyvtáradba, de nem sikerült kibontani az archívumot: {error}. Az archívum itt maradt: {path} — az importálás befejezéséhez bontsd ki vagy töröld kézzel.",
    "”{game}” flyttades till ditt bibliotek, men det gick inte att packa upp arkivet: {error}. Arkivet finns kvar på {path} – packa upp det eller ta bort det manuellt för att slutföra importen.",
    '"{game}" blev flyttet til dit bibliotek, men arkivet kunne ikke pakkes ud: {error}. Arkivet ligger stadig på {path} — pak det ud, eller slet det manuelt for at fuldføre importen.',
    "«{game}» ble flyttet til biblioteket ditt, men arkivet kunne ikke pakkes ut: {error}. Arkivet ligger fortsatt på {path}. Pakk det ut eller slett det manuelt for å fullføre importen.",
    "„{game}“ е преместена в библиотеката ви, но разархивирането е неуспешно: {error}. Архивът остава в {path} — разархивирайте го или го изтрийте ръчно, за да завършите импортирането.",
    "«{game}» به کتابخانه‌تان منتقل شد، اما استخراج فایل فشرده ناموفق بود: {error}. فایل فشرده در {path} باقی مانده است؛ برای تکمیل ورود به کتابخانه، آن را دستی استخراج یا حذف کنید.",
    '"{game}" הועבר לספרייה שלך, אבל חילוץ הארכיון נכשל: {error}. הארכיון נשאר בנתיב {path} — כדי להשלים את הייבוא, יש לחלץ אותו או למחוק אותו ידנית.',
    'ย้าย "{game}" เข้าคลังของคุณแล้ว แต่แตกไฟล์บีบอัดไม่สำเร็จ: {error} ไฟล์บีบอัดยังอยู่ที่ {path} ให้แตกไฟล์หรือลบไฟล์นี้ด้วยตนเองเพื่อให้การนำเข้าเสร็จสมบูรณ์',
    '"{game}" telah dipindahkan ke pustaka anda, tetapi arkib gagal diekstrak: {error}. Arkib masih berada di {path} — ekstrak atau padamkannya secara manual untuk menyelesaikan import.',
    '"{game}" আপনার লাইব্রেরিতে সরানো হয়েছে, কিন্তু আর্কাইভ থেকে ফাইল বের করা যায়নি: {error}। আর্কাইভটি {path}-এ রাখা আছে। ইমপোর্ট শেষ করতে নিজে আর্কাইভ থেকে ফাইল বের করুন বা আর্কাইভটি মুছে ফেলুন।',
    '"{game}" kitabxananıza köçürüldü, lakin arxivi açmaq mümkün olmadı: {error}. Arxiv bu yolda saxlanılıb: {path}. İdxalı tamamlamaq üçün onu əl ilə açın və ya silin.',
    "«{game}» кітапханаңызға көшірілді, бірақ архивті ашу мүмкін болмады: {error}. Архив {path} жолында қалды. Импортты аяқтау үшін архивті қолмен ашыңыз немесе жойыңыз.",
    '"{game}" kutubxonangizga ko‘chirildi, lekin arxivni ochib bo‘lmadi: {error}. Arxiv {path} manzilida qoldi — importni yakunlash uchun uni qo‘lda oching yoki o‘chirib tashlang.',
  ],
  autoDeleteFailed: [
    "{game} se importó correctamente, pero no se pudo eliminar del cliente de descargas: {error}. Elimínalo manualmente.",
    "{game} 已成功导入，但无法从下载客户端删除：{error}。请手动删除。",
    "{game} सफलतापूर्वक आयात हुआ, लेकिन डाउनलोड क्लाइंट से हटाया नहीं जा सका: {error}। इसे मैन्युअल रूप से हटाएं।",
    "{game} wurde erfolgreich importiert, konnte aber nicht aus dem Download-Client gelöscht werden: {error}. Lösche es manuell.",
    "{game} は正常にインポートされましたが、ダウンロードクライアントから削除できませんでした: {error}。手動で削除してください。",
    "{game} a bien été importé, mais sa suppression du client de téléchargement a échoué : {error}. Supprimez-le manuellement.",
    "{game} foi importado, mas não foi possível removê-lo do cliente de download: {error}. Remova-o manualmente.",
    "تم استيراد {game} بنجاح، لكن تعذر حذفه من عميل التنزيل: {error}. يُرجى حذفه يدويًا.",
    "{game}을(를) 가져왔지만 다운로드 클라이언트에서 제거하지 못했습니다: {error}. 직접 삭제하세요.",
    "{game} 已成功匯入，但無法從下載用戶端刪除：{error}。請手動刪除。",
    "Đã nhập {game} nhưng không thể xóa khỏi trình tải xuống: {error}. Hãy tự xóa.",
    "{game} berhasil diimpor, tetapi tidak dapat dihapus dari klien unduhan: {error}. Hapus secara manual.",
    "«{game}» è stato importato, ma non è stato possibile rimuoverlo dal client di download: {error}. Rimuovilo manualmente.",
    '"{game}" is geïmporteerd, maar kon niet uit de downloadclient worden verwijderd: {error}. Verwijder de download handmatig.',
    "Grę „{game}” zaimportowano, ale nie udało się usunąć jej z klienta pobierania: {error}. Usuń ją ręcznie.",
    '"{game}" foi importado com êxito, mas não foi possível removê-lo do cliente de transferências: {error}. Remova-o manualmente.',
    "Игра «{game}» успешно импортирована, но удалить её из клиента загрузки не удалось: {error}. Удалите её вручную.",
    "Гру «{game}» успішно імпортовано, але не вдалося видалити її зі списку клієнта завантажень: {error}. Видаліть її вручну.",
    '"{game}" başarıyla içe aktarıldı ancak indirme istemcisinden kaldırılamadı: {error}. Lütfen elle kaldırın.',
    "Hra „{game}“ byla úspěšně importována, ale nepodařilo se ji odstranit ze stahovacího klienta: {error}. Odstraňte ji ručně.",
    "A(z) „{game}” importálása sikerült, de nem sikerült eltávolítani a letöltőkliensből: {error}. Távolítsd el kézzel.",
    "”{game}” har importerats, men det gick inte att ta bort det från nedladdningsklienten: {error}. Ta bort det manuellt.",
    '"{game}" blev importeret, men kunne ikke fjernes fra downloadklienten: {error}. Fjern det manuelt.',
    "«{game}» ble importert, men kunne ikke fjernes fra nedlastingsklienten: {error}. Fjern det manuelt.",
    "„{game}“ е импортирана успешно, но не можа да бъде премахната от клиента за изтегляне: {error}. Премахнете я ръчно.",
    "«{game}» با موفقیت به کتابخانه اضافه شد، اما حذف آن از برنامهٔ دانلود ناموفق بود: {error}. لطفاً آن را دستی حذف کنید.",
    '"{game}" יובא בהצלחה, אבל הסרת ההורדה מתוכנת ההורדות נכשלה: {error}. יש להסיר אותה ידנית.',
    'นำเข้า "{game}" สำเร็จแล้ว แต่ลบรายการนี้ออกจากโปรแกรมดาวน์โหลดไม่สำเร็จ: {error} โปรดลบรายการนี้ด้วยตนเอง',
    '"{game}" berjaya diimport, tetapi gagal dialih keluar daripada klien muat turun: {error}. Sila alih keluarnya secara manual.',
    '"{game}" ইমপোর্ট হয়েছে, কিন্তু ডাউনলোড ক্লায়েন্ট থেকে এটি সরানো যায়নি: {error}। নিজে এটি সরিয়ে ফেলুন।',
    '"{game}" uğurla idxal edildi, lakin onu endirmə proqramından silmək mümkün olmadı: {error}. Onu əl ilə silin.',
    "«{game}» сәтті импортталды, бірақ оны жүктеу клиентінен өшіру мүмкін болмады: {error}. Оны қолмен өшіріңіз.",
    '"{game}" import qilindi, lekin uni yuklab olish dasturi ro‘yxatidan olib tashlab bo‘lmadi: {error}. Uni qo‘lda olib tashlang.',
  ],
  errorReportSent: [
    "Questarr detectó un error y envió un informe de diagnóstico automáticamente. Código de soporte: {code}.",
    "Questarr 检测到错误并自动发送了诊断报告。支持代码：{code}。",
    "Questarr ने त्रुटि पहचानी और निदान रिपोर्ट अपने आप भेजी। सहायता कोड: {code}।",
    "Questarr hat einen Fehler erkannt und automatisch einen Diagnosebericht gesendet. Support-Code: {code}.",
    "Questarr がエラーを検出し、診断レポートを自動送信しました。サポートコード: {code}。",
    "Questarr a détecté une erreur et envoyé automatiquement un rapport de diagnostic. Code d’assistance : {code}.",
    "O Questarr detectou um erro e enviou automaticamente um relatório de diagnóstico. Código de suporte: {code}.",
    "اكتشف Questarr خطأ وأرسل تقرير تشخيص تلقائيًا. رمز الدعم: {code}.",
    "Questarr에서 오류를 감지해 진단 보고서를 자동으로 보냈습니다. 지원 코드: {code}.",
    "Questarr 偵測到錯誤並自動傳送診斷報告。支援代碼：{code}。",
    "Questarr phát hiện lỗi và tự động gửi báo cáo chẩn đoán. Mã hỗ trợ: {code}.",
    "Questarr mendeteksi kesalahan dan otomatis mengirim laporan diagnostik. Kode dukungan: {code}.",
    "Questarr ha rilevato un errore e ha inviato automaticamente un rapporto diagnostico. Codice di assistenza: {code}.",
    "Questarr heeft een fout gedetecteerd en automatisch een diagnostisch rapport verstuurd. Supportcode: {code}.",
    "Questarr wykrył błąd i automatycznie wysłał raport diagnostyczny. Kod dla pomocy technicznej: {code}.",
    "O Questarr detetou um erro e enviou automaticamente um relatório de diagnóstico. Código de suporte: {code}.",
    "Questarr обнаружил ошибку и автоматически отправил диагностический отчёт. Код для службы поддержки: {code}.",
    "Questarr виявив помилку й автоматично надіслав звіт діагностики. Код для служби підтримки: {code}.",
    "Questarr bir hata algıladı ve otomatik olarak bir tanılama raporu gönderdi. Destek kodu: {code}.",
    "Questarr zjistil chybu a automaticky odeslal diagnostickou zprávu. Kód pro podporu: {code}.",
    "A Questarr hibát észlelt, és automatikusan elküldött egy diagnosztikai jelentést. Támogatási kód: {code}.",
    "Questarr upptäckte ett fel och skickade automatiskt en diagnostikrapport. Supportkod: {code}.",
    "Questarr registrerede en fejl og sendte automatisk en diagnoserapport. Supportkode: {code}.",
    "Questarr oppdaget en feil og sendte automatisk en diagnoserapport. Brukerstøttekode: {code}.",
    "Questarr откри грешка и автоматично изпрати диагностичен отчет. Код за поддръжка: {code}.",
    "Questarr خطایی تشخیص داد و به‌طور خودکار گزارش عیب‌یابی فرستاد. کد پشتیبانی: {code}.",
    "Questarr זיהה שגיאה ושלח דוח אבחון באופן אוטומטי. קוד לתמיכה: {code}.",
    "Questarr ตรวจพบข้อผิดพลาดและส่งรายงานการวินิจฉัยโดยอัตโนมัติแล้ว รหัสสำหรับติดต่อฝ่ายสนับสนุน: {code}",
    "Questarr mengesan ralat dan menghantar laporan diagnostik secara automatik. Kod sokongan: {code}.",
    "Questarr একটি ত্রুটি শনাক্ত করে স্বয়ংক্রিয়ভাবে ত্রুটি নির্ণয়ের রিপোর্ট পাঠিয়েছে। সাপোর্ট কোড: {code}।",
    "Questarr xəta aşkarladı və avtomatik olaraq diaqnostika hesabatı göndərdi. Dəstək kodu: {code}.",
    "Questarr қатені анықтап, диагностикалық есепті автоматты түрде жіберді. Қолдау коды: {code}.",
    "Questarr xatoni aniqladi va diagnostika hisobotini avtomatik yubordi. Yordam xizmati uchun kod: {code}.",
  ],
  errorReportFailed: [
    "Questarr detectó un error, pero no pudo enviar el informe de diagnóstico automático ({error}).",
    "Questarr 检测到错误，但无法发送自动诊断报告（{error}）。",
    "Questarr ने त्रुटि पहचानी, लेकिन स्वचालित निदान रिपोर्ट नहीं भेज सका ({error})।",
    "Questarr hat einen Fehler erkannt, konnte den automatischen Diagnosebericht aber nicht senden ({error}).",
    "Questarr がエラーを検出しましたが、自動診断レポートを送信できませんでした ({error})。",
    "Questarr a détecté une erreur, mais n’a pas pu envoyer le rapport de diagnostic automatique ({error}).",
    "O Questarr detectou um erro, mas não conseguiu enviar o relatório automático de diagnóstico ({error}).",
    "اكتشف Questarr خطأ، لكنه تعذر عليه إرسال تقرير التشخيص التلقائي ({error}).",
    "Questarr에서 오류를 감지했지만 자동 진단 보고서를 보내지 못했습니다({error}).",
    "Questarr 偵測到錯誤，但無法傳送自動診斷報告（{error}）。",
    "Questarr phát hiện lỗi nhưng không thể gửi báo cáo chẩn đoán tự động ({error}).",
    "Questarr mendeteksi kesalahan, tetapi gagal mengirim laporan diagnostik otomatis ({error}).",
    "Questarr ha rilevato un errore, ma non è riuscito a inviare automaticamente il rapporto diagnostico ({error}).",
    "Questarr heeft een fout gedetecteerd, maar kon het diagnostische rapport niet automatisch versturen ({error}).",
    "Questarr wykrył błąd, ale nie udało się automatycznie wysłać raportu diagnostycznego ({error}).",
    "O Questarr detetou um erro, mas não conseguiu enviar o relatório de diagnóstico automático ({error}).",
    "Questarr обнаружил ошибку, но не смог автоматически отправить диагностический отчёт ({error}).",
    "Questarr виявив помилку, але не зміг автоматично надіслати звіт діагностики ({error}).",
    "Questarr bir hata algıladı ancak otomatik tanılama raporunu gönderemedi ({error}).",
    "Questarr zjistil chybu, ale diagnostickou zprávu se nepodařilo automaticky odeslat ({error}).",
    "A Questarr hibát észlelt, de nem tudta elküldeni az automatikus diagnosztikai jelentést ({error}).",
    "Questarr upptäckte ett fel men kunde inte skicka diagnostikrapporten automatiskt ({error}).",
    "Questarr registrerede en fejl, men kunne ikke sende den automatiske diagnoserapport ({error}).",
    "Questarr oppdaget en feil, men kunne ikke sende den automatiske diagnoserapporten ({error}).",
    "Questarr откри грешка, но не успя да изпрати автоматичния диагностичен отчет ({error}).",
    "Questarr خطایی تشخیص داد، اما نتوانست گزارش عیب‌یابی را به‌طور خودکار بفرستد ({error}).",
    "Questarr זיהה שגיאה, אך לא הצליח לשלוח את דוח האבחון האוטומטי ({error}).",
    "Questarr ตรวจพบข้อผิดพลาด แต่ไม่สามารถส่งรายงานการวินิจฉัยโดยอัตโนมัติได้ ({error})",
    "Questarr mengesan ralat tetapi tidak dapat menghantar laporan diagnostik secara automatik ({error}).",
    "Questarr একটি ত্রুটি শনাক্ত করেছে, কিন্তু স্বয়ংক্রিয়ভাবে ত্রুটি নির্ণয়ের রিপোর্ট পাঠাতে পারেনি ({error})।",
    "Questarr xəta aşkarladı, lakin avtomatik diaqnostika hesabatını göndərə bilmədi ({error}).",
    "Questarr қатені анықтады, бірақ диагностикалық есепті автоматты түрде жібере алмады ({error}).",
    "Questarr xatoni aniqladi, lekin diagnostika hisobotini avtomatik yubora olmadi ({error}).",
  ],
  errorOccurred: [
    "Questarr encontró un error inesperado. Selecciona para revisarlo y, si quieres, enviar un informe de diagnóstico para ayudar a corregirlo.",
    "Questarr 遇到意外错误。点击查看，并可选择发送诊断报告来协助修复问题。",
    "Questarr में अप्रत्याशित त्रुटि हुई। क्लिक करके इसकी समीक्षा करें और, यदि चाहें, तो समस्या ठीक करने में मदद के लिए निदान रिपोर्ट भेजें।",
    "Questarr ist auf einen unerwarteten Fehler gestoßen. Klicke hier, um ihn zu prüfen und bei Bedarf einen Diagnosebericht zur Fehlerbehebung zu senden.",
    "Questarr で予期しないエラーが発生しました。クリックして確認し、修正に役立つ診断レポートを送信するか選択してください。",
    "Questarr a rencontré une erreur inattendue. Cliquez pour l’examiner et, si vous le souhaitez, envoyer un rapport de diagnostic pour aider à la corriger.",
    "O Questarr encontrou um erro inesperado. Clique para revisar e, se quiser, enviar um relatório de diagnóstico para ajudar a corrigi-lo.",
    "واجه Questarr خطأ غير متوقع. انقر للمراجعة وإرسال تقرير تشخيص اختياري للمساعدة في إصلاحه.",
    "Questarr에서 예기치 않은 오류가 발생했습니다. 클릭해 확인하고 문제 해결에 도움이 되는 진단 보고서를 보낼 수 있습니다.",
    "Questarr 遇到非預期錯誤。按一下即可檢查，並可選擇傳送診斷報告協助修正問題。",
    "Questarr gặp lỗi không mong muốn. Hãy nhấn để xem và tùy chọn gửi báo cáo chẩn đoán giúp khắc phục.",
    "Questarr mengalami kesalahan tak terduga. Klik untuk meninjau dan, jika mau, mengirim laporan diagnostik agar masalah dapat diperbaiki.",
    "Questarr ha riscontrato un errore imprevisto. Fai clic per esaminare l’errore e, se vuoi, inviare un rapporto diagnostico per contribuire a risolverlo.",
    "Er is een onverwachte fout opgetreden in Questarr. Klik om de fout te bekijken en eventueel een diagnostisch rapport te versturen om te helpen de fout op te lossen.",
    "W Questarr wystąpił nieoczekiwany błąd. Kliknij, aby sprawdzić szczegóły. Jeśli chcesz pomóc w usunięciu błędu, możesz wysłać raport diagnostyczny.",
    "Ocorreu um erro inesperado no Questarr. Clique para consultar os detalhes e, se quiser, enviar um relatório de diagnóstico para ajudar a corrigir o erro.",
    "В Questarr произошла непредвиденная ошибка. Нажмите, чтобы посмотреть подробности и при желании отправить диагностический отчёт, который поможет устранить ошибку.",
    "У Questarr сталася неочікувана помилка. Натисніть, щоб переглянути відомості про неї та, за бажання, надіслати звіт діагностики, який допоможе її виправити.",
    "Questarr beklenmedik bir hatayla karşılaştı. Hatayı incelemek için tıklayın. Sorunun giderilmesine yardımcı olmak için dilerseniz bir tanılama raporu gönderebilirsiniz.",
    "V aplikaci Questarr došlo k neočekávané chybě. Kliknutím zobrazíte podrobnosti. Pak můžete odeslat diagnostickou zprávu, která pomůže s opravou.",
    "Váratlan hiba történt a Questarrban. Kattints a részletek megtekintéséhez. Ha szeretnél segíteni a hiba javításában, diagnosztikai jelentést is küldhetsz.",
    "Ett oväntat fel uppstod i Questarr. Klicka för att granska felet. Om du vill kan du skicka en diagnostikrapport för att hjälpa till att åtgärda det.",
    "Der opstod en uventet fejl i Questarr. Klik for at se detaljerne. Du kan også sende en diagnoserapport for at hjælpe med at rette fejlen.",
    "Det oppsto en uventet feil i Questarr. Klikk for å se over feilen. Du kan også sende en diagnoserapport for å bidra til å rette den.",
    "В Questarr възникна неочаквана грешка. Щракнете, за да прегледате подробностите и по желание да изпратите диагностичен отчет, който да помогне за отстраняването ѝ.",
    "Questarr با خطایی غیرمنتظره روبه‌رو شد. برای بررسی کلیک کنید. در صورت تمایل، می‌توانید برای کمک به رفع خطا گزارش عیب‌یابی بفرستید.",
    "אירעה שגיאה לא צפויה ב־Questarr. לחיצה תציג את הפרטים ותאפשר לשלוח דוח אבחון כדי לסייע בתיקון השגיאה.",
    "Questarr พบข้อผิดพลาดที่ไม่คาดคิด คลิกเพื่อดูรายละเอียด หากต้องการช่วยแก้ไขปัญหา คุณสามารถส่งรายงานการวินิจฉัยได้",
    "Questarr mengalami ralat yang tidak dijangka. Klik untuk menyemak ralat. Jika mahu, anda boleh menghantar laporan diagnostik untuk membantu membetulkannya.",
    "Questarr-এ একটি অপ্রত্যাশিত ত্রুটি ঘটেছে। বিস্তারিত দেখতে ক্লিক করুন। ত্রুটি ঠিক করতে সহায়তার জন্য চাইলে ত্রুটি নির্ণয়ের রিপোর্ট পাঠাতে পারেন।",
    "Questarr-da gözlənilməz xəta baş verdi. Xətanı nəzərdən keçirmək üçün klikləyin. İstəsəniz, xətanın aradan qaldırılmasına kömək etmək üçün diaqnostika hesabatı göndərə bilərsiniz.",
    "Questarr қолданбасында күтпеген қате орын алды. Қатені қарап шығу үшін осы хабарландыруды басыңыз. Қаласаңыз, қатені түзетуге көмектесу үшін диагностикалық есеп жібере аласыз.",
    "Questarr’da kutilmagan xato yuz berdi. Xatoni ko‘rib chiqish uchun bosing. Uni tuzatishga yordam berish uchun diagnostika hisobotini yuborishingiz mumkin.",
  ],
  securityFlagged: [
    "{game} fue señalado y puesto en cuarentena. Motivo: {reason}.",
    "{game} 已被标记并隔离。原因：{reason}。",
    "{game} को चिह्नित करके क्वारंटीन किया गया। कारण: {reason}।",
    "{game} wurde markiert und unter Quarantäne gestellt. Grund: {reason}.",
    "{game} は検出され、隔離されました。理由: {reason}。",
    "{game} a été signalé et mis en quarantaine. Motif : {reason}.",
    "{game} foi sinalizado e colocado em quarentena. Motivo: {reason}.",
    "تم رصد {game} ووضعه في العزل. السبب: {reason}.",
    "{game}이(가) 탐지되어 격리되었습니다. 사유: {reason}.",
    "{game} 已遭標記並隔離。原因：{reason}。",
    "{game} bị đánh dấu và cách ly. Lý do: {reason}.",
    "{game} ditandai dan dikarantina. Alasan: {reason}.",
    "«{game}» è stato segnalato e messo in quarantena. {reason}",
    '"{game}" is gemarkeerd en in quarantaine geplaatst. {reason}',
    "Grę „{game}” oznaczono jako podejrzaną i przeniesiono do kwarantanny. {reason}",
    '"{game}" foi assinalado e colocado em quarentena. {reason}',
    "Игра «{game}» помечена как подозрительная и помещена в карантин. {reason}",
    "Гру «{game}» позначено як підозрілу й поміщено в карантин. {reason}",
    '"{game}" işaretlendi ve karantinaya alındı. {reason}',
    "Hra „{game}“ byla označena a přesunuta do karantény. {reason}",
    "A(z) „{game}” gyanúsként lett megjelölve és karanténba került. {reason}",
    "”{game}” flaggades och sattes i karantän. {reason}",
    '"{game}" blev markeret og sat i karantæne. {reason}',
    "«{game}» ble flagget og satt i karantene. {reason}",
    "„{game}“ е маркирана и поставена под карантина. {reason}",
    "«{game}» علامت‌گذاری و قرنطینه شد. {reason}",
    '"{game}" סומן והועבר להסגר. {reason}',
    '"{game}" ถูกทำเครื่องหมายและกักกันแล้ว {reason}',
    '"{game}" telah ditandakan dan dikuarantin. {reason}',
    '"{game}" চিহ্নিত করে কোয়ারেন্টিনে রাখা হয়েছে। {reason}',
    '"{game}" işarələndi və karantinə alındı. {reason}',
    "«{game}» күмәнді деп белгіленіп, карантинге алынды. {reason}",
    '"{game}" shubhali deb belgilandi va karantinga olindi. {reason}',
  ],
  unknownError: [
    "error desconocido",
    "未知错误",
    "अज्ञात त्रुटि",
    "unbekannter Fehler",
    "不明なエラー",
    "erreur inconnue",
    "erro desconhecido",
    "خطأ غير معروف",
    "알 수 없는 오류",
    "未知錯誤",
    "lỗi không xác định",
    "kesalahan tidak diketahui",
    "errore sconosciuto",
    "onbekende fout",
    "nieznany błąd",
    "erro desconhecido",
    "неизвестная ошибка",
    "невідома помилка",
    "bilinmeyen hata",
    "neznámá chyba",
    "ismeretlen hiba",
    "okänt fel",
    "ukendt fejl",
    "ukjent feil",
    "неизвестна грешка",
    "خطای ناشناخته",
    "שגיאה לא ידועה",
    "ข้อผิดพลาดที่ไม่ทราบสาเหตุ",
    "ralat tidak diketahui",
    "অজানা ত্রুটি",
    "naməlum xəta",
    "белгісіз қате",
    "noma’lum xato",
  ],
};
export function matchNotification(
  title: string,
  message: string
):
  | {
      key: MessageKey;
      params: MessageParams;
    }
  | undefined {
  if (title === "Questarr" && message === "Test notification from Questarr")
    return { key: "testNotification", params: {} };
  let match: RegExpMatchArray | null;
  if (title === "Game Released" && (match = message.match(/^(.*) has been released!$/)))
    return { key: "gameReleased", params: { game: match[1]! } };
  if (title === "Game Delayed" && (match = message.match(/^(.*) has been delayed to (.*)$/)))
    return { key: "gameDelayed", params: { game: match[1]!, date: match[2]! } };
  if (title === "Game Delayed" && (match = message.match(/^(.*) has been delayed$/)))
    return { key: "gameDelayedNoDate", params: { game: match[1]! } };
  if (title === "Download Completed" && (match = message.match(/^Download finished for (.*)$/)))
    return { key: "downloadFinished", params: { game: match[1]! } };
  if (
    title === "Import needs attention" &&
    (match = message.match(
      /^"(.*)" finished downloading but the file path could not be resolved from the download client\. Check Settings → Path Mappings or trigger the import manually\.$/
    ))
  )
    return { key: "importRemotePath", params: { game: match[1]! } };
  if (
    title === "Import needs attention" &&
    (match = message.match(
      /^"(.*)" finished downloading but its local path could not be accessed\. Check Settings → Path Mappings or trigger the import manually\.$/
    ))
  )
    return { key: "importLocalPath", params: { game: match[1]! } };
  if (
    title === "Import needs attention" &&
    (match = message.match(
      /^The import of "([\s\S]*)" was interrupted\. Review it in Pending Imports to run it again\.$/
    ))
  )
    return { key: "importInterrupted", params: { game: match[1]! } };
  if (
    title === "Import needs attention" &&
    (match = message.match(
      /^"([\s\S]*)" finished downloading but the download client removed it before Questarr could import it\. Review it in Pending Imports and select the downloaded files\.$/
    ))
  )
    return { key: "downloadRemovedBeforeImport", params: { game: match[1]! } };
  if (
    title === "Download Aborted" &&
    (match = message.match(/^Download aborted for "(.*)": ([\s\S]*)$/))
  )
    return { key: "downloadAborted", params: { game: match[1]!, error: match[2]! } };
  if (
    title === "Download Failed" &&
    (match = message.match(
      /^Download for "(.*)" disappeared from the download client before completing and has been marked as failed\. If it actually finished, you may need to import it manually\.$/
    ))
  )
    return { key: "downloadFailed", params: { game: match[1]! } };
  if (
    title === "Release Flagged for Review" &&
    (match = message.match(/^(.*): ([\s\S]*)\. Please review and choose\.$/))
  )
    return { key: "releaseReview", params: { game: match[1]!, reason: match[2]! } };
  if (
    title === "Download Started" &&
    (match = message.match(/^Started downloading (.*) via (Usenet|Torrent)$/))
  )
    return { key: "downloadStarted", params: { release: match[1]!, method: match[2]! } };
  if (title === "Game Available" && (match = message.match(/^(.*) is now available for download$/)))
    return { key: "gameAvailable", params: { game: match[1]! } };
  if (
    title === "Content Available" &&
    (match = message.match(/^(.*) is available for (.*)\. Review and choose\.$/))
  )
    return { key: "contentAvailable", params: { content: match[1]!, game: match[2]! } };
  if (
    title === "Multiple Results Found" &&
    (match = message.match(/^(\d+) result\(s\) found for (.*)\. Please review and choose\.$/))
  )
    return { key: "multipleResults", params: { count: match[1]!, game: match[2]! } };
  if (
    title === "Game Updates Available" &&
    (match = message.match(/^(\d+) update\(s\) found for (.*)$/))
  )
    return { key: "updatesAvailable", params: { count: match[1]!, game: match[2]! } };
  if (
    title === "Game Packs Available" &&
    (match = message.match(/^(\d+) pack\/add-on result\(s\) found for (.*)$/))
  )
    return { key: "packsAvailable", params: { count: match[1]!, game: match[2]! } };
  if (
    title === "Available on xREL.to" &&
    (match = message.match(/^(.*) is listed on xREL\.to: ([\s\S]*)$/))
  )
    return { key: "xrelAvailable", params: { game: match[1]!, release: match[2]! } };
  if (
    title === "Steam Wishlist Synced" &&
    (match = message.match(/^Successfully added (\d+) games from your Steam Wishlist\.$/))
  )
    return { key: "steamSynced", params: { count: match[1]! } };
  if (
    title === "Import extraction failed" &&
    (match = message.match(
      /^"([\s\S]*)" was moved into your library, but extracting the archive failed: ([\s\S]*)\. The archive is left at ([\s\S]*) — extract or delete it manually to finish the import\.$/
    ))
  )
    return {
      key: "importExtractionFailed",
      params: { game: match[1]!, error: match[2]!, path: match[3]! },
    };
  if (
    title === "Auto-delete failed" &&
    (match = message.match(
      /^"([\s\S]*)" was imported successfully, but removing it from the download client failed: ([\s\S]*)\. Please remove it manually\.$/
    ))
  )
    return { key: "autoDeleteFailed", params: { game: match[1]!, error: match[2]! } };
  if (
    title === "Automated error report sent" &&
    (match = message.match(
      /^Questarr detected an error and automatically sent a diagnostic report\. Support code: ([\s\S]*)\.$/
    ))
  )
    return { key: "errorReportSent", params: { code: match[1]! } };
  if (
    title === "Automated error report failed" &&
    (match = message.match(
      /^Questarr detected an error but could not send the automatic diagnostic report \(([\s\S]*)\)\.$/
    ))
  )
    return { key: "errorReportFailed", params: { error: match[1]! } };
  if (
    title === "An error occurred" &&
    message ===
      "Questarr encountered an unexpected error. Click to review and optionally send a diagnostic report to help fix it."
  )
    return { key: "errorOccurred", params: {} };
  if (
    title.startsWith("Security Alert: Download Flagged by ") &&
    (match = message.match(/^"(.*)" was flagged and quarantined\. ([\s\S]*)$/))
  )
    return { key: "securityFlagged", params: { game: match[1]!, reason: match[2]! } };
  return undefined;
}

/** Source templates keep English substitutions on the same bidi-safe path as translations. */
export const ENGLISH_MESSAGE_TEMPLATES: Record<MessageKey, string> = {
  testNotification: "Test notification from Questarr",
  gameReleased: "{game} has been released!",
  gameDelayed: "{game} has been delayed to {date}",
  gameDelayedNoDate: "{game} has been delayed",
  downloadFinished: "Download finished for {game}",
  importRemotePath:
    '"{game}" finished downloading but the file path could not be resolved from the download client. Check Settings → Path Mappings or trigger the import manually.',
  importLocalPath:
    '"{game}" finished downloading but its local path could not be accessed. Check Settings → Path Mappings or trigger the import manually.',
  importInterrupted:
    'The import of "{game}" was interrupted. Review it in Pending Imports to run it again.',
  downloadRemovedBeforeImport:
    '"{game}" finished downloading but the download client removed it before Questarr could import it. Review it in Pending Imports and select the downloaded files.',
  downloadAborted: 'Download aborted for "{game}": {error}',
  downloadFailed:
    'Download for "{game}" disappeared from the download client before completing and has been marked as failed. If it actually finished, you may need to import it manually.',
  releaseReview: "{game}: {reason}. Please review and choose.",
  downloadStarted: "Started downloading {release} via {method}",
  gameAvailable: "{game} is now available for download",
  contentAvailable: "{content} is available for {game}. Review and choose.",
  multipleResults: "{count} result(s) found for {game}. Please review and choose.",
  updatesAvailable: "{count} update(s) found for {game}",
  packsAvailable: "{count} pack/add-on result(s) found for {game}",
  xrelAvailable: "{game} is listed on xREL.to: {release}",
  steamSynced: "Successfully added {count} games from your Steam Wishlist.",
  importExtractionFailed:
    '"{game}" was moved into your library, but extracting the archive failed: {error}. The archive is left at {path} — extract or delete it manually to finish the import.',
  autoDeleteFailed:
    '"{game}" was imported successfully, but removing it from the download client failed: {error}. Please remove it manually.',
  errorReportSent:
    "Questarr detected an error and automatically sent a diagnostic report. Support code: {code}.",
  errorReportFailed:
    "Questarr detected an error but could not send the automatic diagnostic report ({error}).",
  errorOccurred:
    "Questarr encountered an unexpected error. Click to review and optionally send a diagnostic report to help fix it.",
  securityFlagged: '"{game}" was flagged and quarantined. {reason}',
  unknownError: "unknown error",
};

/** Render only source-proven app notifications; unknown bodies remain unchanged. */
export function localizeOutboundNotification(
  title: string,
  message: string,
  locale: unknown,
  metadata?: unknown
): { title: string; message: string } {
  const language = normalizeNotificationLanguage(locale);
  if (metadata !== null && metadata !== undefined)
    return {
      title: getNotificationTitle(title, language),
      message: localizeServiceMessage(message, metadata, language),
    };
  const match = matchNotification(title, message);
  const template = match ? MESSAGES[match.key][getNotificationCatalogIndex(language)] : undefined;
  const sourceTemplate =
    match && language === "en" ? ENGLISH_MESSAGE_TEMPLATES[match.key] : template;
  const translatedMessage =
    sourceTemplate && match
      ? sourceTemplate.replace(/\{([a-z]+)\}/g, (placeholder, key: string) => {
          const value = match.params[key];
          if (value === undefined) return placeholder;
          const interpolated =
            key === "count"
              ? language === "en"
                ? value
                : new Intl.NumberFormat(language).format(Number(value))
              : key === "error" && value === "unknown error" && language !== "en"
                ? (MESSAGES.unknownError[getNotificationCatalogIndex(language)] ?? value)
                : value;
          return language === "en" ? interpolated : isolateBidirectionalValue(interpolated);
        })
      : message;
  return { title: getNotificationTitle(title, language), message: translatedMessage };
}
