export const business = {
  name: 'ERSOYLAR Mobil Asansör',
  contact: 'Mehmet Ersoy',
  phoneDisplay: '0545 576 40 50',
  phone: '+905455764050',
  whatsapp: '905455764050',
  area: 'Sancaktepe ve çevresi · İstanbul Anadolu Yakası',
  origin: 'https://mobilyukasansoru.com.tr',
} as const

export const districts = ['Sancaktepe', 'Ümraniye', 'Çekmeköy', 'Sultanbeyli', 'Ataşehir', 'Kartal', 'Maltepe', 'Pendik', 'Tuzla', 'Kadıköy', 'Üsküdar', 'Beykoz']

export function whatsappUrl(message = 'Merhaba Mehmet Bey, mobil yük asansörü hizmeti hakkında bilgi almak istiyorum.') {
  return `https://wa.me/${business.whatsapp}?text=${encodeURIComponent(message)}`
}

export const navigation = [
  { id: 'anasayfa', label: 'Anasayfa' },
  { id: 'kurumsal', label: 'Kurumsal' },
  { id: 'hizmetler', label: 'Hizmetimiz' },
  { id: 'surec', label: 'Nasıl Çalışır?' },
  { id: 'sss', label: 'Sık Sorulanlar' },
] as const

export const services = [
  { icon: 'building' as const, title: 'Katlar arası yük aktarımı', text: 'Yükün bulunduğu kat ile aktarılacağı seviye arasında mobil yük asansörüyle çalışma planlanır. İşin kapsamı, yük ve erişim bilgilerine göre değerlendirilir.', detail: 'Kat ve aktarım noktası' },
  { icon: 'platform' as const, title: 'Balkon ve cepheden yük taşıma', text: 'Balkon açıklığı, araç yaklaşımı ve çevredeki engeller birlikte ele alınır. Uygun erişim noktasının belirlenmesi, işin doğru başlamasına yardımcı olur.', detail: 'Konum ve yaklaşım alanı' },
  { icon: 'box' as const, title: 'Yükünüze göre planlama', text: 'Malzemenin niteliği, boyutu ve tahmini ağırlığı paylaşılır. Çalışma alanı ve aktarım yönü netleştirilerek ihtiyacınıza uygun bir plan üzerinde görüşülür.', detail: 'Yük bilgisi ve hazırlık' },
]

export const process = [
  { title: 'İhtiyacınızı paylaşın.', text: 'Çalışma konumunu, kat bilgisini ve taşınacak yükün kısa açıklamasını iletin. Varsa erişim noktasını gösteren fotoğrafları WhatsApp üzerinden paylaşabilirsiniz.' },
  { title: 'Erişim noktasını netleştirelim.', text: 'Araç yaklaşımı, balkon ya da cephe açıklığı ve çalışma alanı birlikte değerlendirilir. İşi etkileyebilecek ayrıntılar başlangıçta konuşulur.' },
  { title: 'İşin planını oluşturalım.', text: 'Yükün hangi noktadan alınacağı, hangi seviyeye aktarılacağı ve gerekli hazırlıklar belirlenir. İşin kapsamı ve zamanlaması bu bilgilere göre görüşülür.' },
  { title: 'Aktarımı planlanan noktada tamamlayalım.', text: 'Mobil yük asansörüyle aktarım, belirlenen çalışma düzenine göre ilerler. Yükün alınacağı ve teslim edileceği noktaların hazır olması sürecin bir parçasıdır.' },
]

export const faqs = [
  { question: 'Mobil yük asansörü nedir?', answer: 'Mobil yük asansörü, araçla çalışma noktasına getirilen ve yükü ray üzerinde ilerleyen bir platformla katlar arasında aktaran asansördür. Yük, balkon veya uygun bir cephe açıklığından alınır ya da bırakılır. Uygunluk; kat, yük ve araç yaklaşımı birlikte değerlendirilerek belirlenir.' },
  { question: 'Hangi bölgelerde hizmet veriyorsunuz?', answer: 'Sancaktepe ve çevresi ile İstanbul Anadolu Yakası’nda mobil yük asansörü hizmeti için iletişime geçebilirsiniz. Çalışma yapılacak konumu paylaşarak işinizin planlamasını görüşebilirsiniz.' },
  { question: 'Fiyat bilgisi almak için neleri paylaşmalıyım?', answer: 'Konum, yükün bulunduğu kat, aktarılacak seviye, yükün türü ve yaklaşık boyutları değerlendirmeye yardımcı olur. Araç yaklaşımı ve çalışma alanının durumu da işin kapsamını etkiler. Bu bilgileri Mehmet Ersoy ile paylaşarak teklif görüşmesi yapabilirsiniz.' },
  { question: 'Yükümün asansöre uygun olduğunu nasıl öğrenebilirim?', answer: 'Yükün ölçülerini, tahmini ağırlığını ve varsa fotoğrafını paylaşın. Yükün niteliği ve erişim koşulları birlikte değerlendirilmelidir; her yük için aynı çalışma koşulları varsayılmaz.' },
  { question: 'Balkon veya cephe fotoğrafı göndermem gerekir mi?', answer: 'Erişim noktasının ve araç yaklaşım alanının fotoğrafları ön değerlendirmeye yardımcı olabilir. Fotoğrafları WhatsApp üzerinden paylaşabilir, ihtiyaç duyulan ek bilgileri görüşme sırasında netleştirebilirsiniz.' },
  { question: 'İş öncesinde hangi hazırlıkları konuşmalıyız?', answer: 'Yüklerin aktarım için hazır olması, alınacak ve bırakılacak noktaların belirlenmesi ve çalışma alanındaki erişim koşulları iş öncesinde görüşülmelidir. Yüke özel hazırlıklar değerlendirme sırasında netleştirilir.' },
]

export const stories = [
  { phase: 'loading', kicker: 'DOĞRU BAŞLANGIÇ', title: 'Her iş, iyi bir\nplanla yükselir.', text: 'Yükün boyutu, bulunduğu kat ve erişim noktası birlikte değerlendirilir. Platform, uygun yükleme noktasında yerini alır.', tag: 'Yük bilgisi · Kat · Erişim' },
  { phase: 'descent', kicker: 'PLANLANAN HAREKET', title: 'Yük yerini alır.\nSüreç ilerler.', text: 'Yük platforma alınır ve ray boyunca aktarılır. Çalışma alanı ile yükün konumu, planlanan hareketin bir parçasıdır.', tag: 'Konumlandırma · Yük aktarımı' },
  { phase: 'arrival', kicker: 'AKTARIM NOKTASI', title: 'Planlanan noktaya.\nDüzenli bir akış.', text: 'Yük, belirlenen aktarım seviyesine ulaşır. Alınacağı ve bırakılacağı noktaların hazır olması çalışma düzenini tamamlar.', tag: 'Sancaktepe · İstanbul Anadolu Yakası' },
] as const
