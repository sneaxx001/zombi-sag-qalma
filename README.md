# Zombi: Sağ Qalma

3D mobil zombi sağ qalma oyunu. Three.js ilə yazılıb, telefon sensoru ilə oynanılır.

## İdarəetmə
- Sol aşağıdakı dairə: hərəkət (virtual joystick)
- Sağ aşağıdakı düymə: atəş (avtomatik nişan alır)
- Kompüterdə: WASD / ox düymələri + Space

## Qaydalar
- Zombilər dalğalarla gəlir. Hər dalğa daha çox və daha sürətli olur.
- 12 gülləlik maqazin var. Bitəndə avtomatik doldurulur.
- Öldürülən zombilərdən bəzən can qutusu düşür (+30 can).
- Can 0 olanda oyun bitir.

## İnkişaf
```bash
npm install
npm run build          # web/ və android/assets/ yaradır
npm run preview        # http://localhost:3000
```

## APK
GitHub Actions `main` budağına hər push-da APK qurur. Artefakt: `ZombiSagQalma-apk`.
Lokal qurmaq üçün (Android SDK + JDK lazımdır):
```bash
npm run build
bash android/build-apk.sh
```
Nəticə: `android/build/ZombiSagQalma.apk`.
