# Sade Colab kullanımı

1. Güncel `MCU_GraphRAG_final.ipynb` dosyasını Colab'a yükle. Depo: https://github.com/myavkat/mcu-graphrag (INF528 proje çatalı; kurs deposuna Pull Request bağlantısı grup tarafından açılacak, henüz oluşturulmadı).
2. Secrets'a `NEO4J_URI`, `NEO4J_USERNAME`, `NEO4J_PASSWORD`, `NEO4J_DATABASE`, `OPENROUTER_API_KEY` ekle; notebook erişimini aç. GPU gerekmez.
3. İlk kurulum hücresini, sonra Connection and model, Graph schema and instructions ve Text2Cypher chatbot kod hücrelerini sırayla çalıştır. Bunlar model isteği göndermez.
4. Önce yalnızca `Q1` soru hücresini çalıştır. Chris Hemsworth cevabı beklenir. Sorunun, üretilen Cypher'ın, ham Neo4j sonucunun ve cevabın çıktısını incele.
5. Başarılıysa diğer soru hücrelerini tek tek çalıştır. Her soru normalde iki, Cypher düzeltmesiyle en fazla üç model çağrısı yapar. Tümünü çalıştır seçeneği 15 soruyu da çalıştırır ve kota tüketir. Hata varsa durup hata mesajını paylaş; tekrar tekrar çalıştırma.
6. Evaluation bölümündeki gold cevap hücresini çalıştır. Sonraki hücrede CORRECT sözlüğüne incelenen soru kimlikleri için 1 veya 0 yaz; yanlışlara CAUSE içinde neden ekle. Ardından bu değerlendirme hücresini çalıştır. Bu hücre LLM çağırmaz.
7. 15 sorunun tamamı çalıştırılıp puanlanınca accuracy ve soru türüne göre sonuçlar gösterilir. Farklı ama geçerli en kısa yollar kabul edilir. Eksik cevap veya yanlış kaynak açıklaması yanlış sayılır. API hataları uçtan uca accuracy'de 0'dır.
8. Colab Files panelinden `chatbot_results.json` ve `evaluation_results.csv` dosyalarını indir. Sonuçlar her soru sonrasında JSON'a kaydedilir. Setup hücresini yeniden çalıştırmak results sözlüğünü sıfırlar; sonuçları önce indir.
9. En alttaki hücrede `# ask("Your question here")` satırındaki # işaretini kaldır, sorunu yaz ve çalıştır. Serbest sorular 15 soruluk puanlamaya dahil edilmez.

Model: `nvidia/nemotron-3.5-super-vl:free`. Ön kontrol veya gizli model fallback'i yok. Bir soru hücresini tekrar çalıştırmak aynı sorunun sonucunu günceller, yeniden model kotası kullanır.

Gold sorgular ve en kısa yol uzunlukları Neo4j'de doğrulandı; sonuçlar `evaluation/neo4j_verification.json` içinde. Asıl notebook `MCU_GraphRAG_final.ipynb` 15 soruluk değerlendirmeyi ve kayıtlı sonuçları içerir; `chatbot/colab_simple.py` aynı kodun metin kopyasıdır. `scripts/build_colab.py` çıktısız ayrı bir kopya oluşturur ve asıl notebook çıktılarının üzerine yazmaz. Hata analizi `evaluation/ERROR_ANALYSIS.md` içindedir.
