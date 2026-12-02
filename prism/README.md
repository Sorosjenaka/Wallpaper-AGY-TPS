# Patch Reasoning Effort untuk Obsidian Prism

**Obsidian Prism** dibuat oleh **RMvdesi**. [Bundel source](obsidian-prism-7cc059d.tar.gz) memuat snapshot resmi tanpa modifikasi dari revisi `7cc059d5b549410cee3e9d70bc8577b3f21b1a06` (`v1.0.8-beta.2`). Installer mengekstraknya, menerapkan patch GPL-3.0-only oleh **0XSoros**, lalu memasang Prism ke direktori plugin tersendiri. [Source upstream di revisi tersebut](https://github.com/RMvdesi/obsidian-prism/tree/7cc059d5b549410cee3e9d70bc8577b3f21b1a06)

Perubahan utama mencakup transform knob dan isian pada jalur drag, jeda efek bintang selama drag, pemulihan ketika tangkapan pointer lepas, dan tes regresi. Installer Kit membuat file `.kit-hide-storage-popup` di direktori plugin Prism agar pengingat otomatis Memory & Conversation DB Guard tidak muncul. Integrasi ini dikelola oleh Wallpaper-AGY-TPS sebagai distribusi komunitas.

File [patch](reasoning-effort.patch), [GPL-3.0](LICENSE), [NOTICE](NOTICE), dan [lisensi pihak ketiga](THIRD_PARTY_NOTICES.md) disertakan bersama sumber upstream yang dipatok di atas. Atribusi slider upstream juga diberikan kepada LLYSH-HANNARI.

Bundel dibuat dari checkout upstream dengan `git archive --format=tar.gz --prefix=obsidian-prism/ -o obsidian-prism-7cc059d.tar.gz 7cc059d5b549410cee3e9d70bc8577b3f21b1a06`. SHA-256 bundel yang diterbitkan: `baa68abc0535c02220a7d34d626f656271b1a943ba59373ce315bcd379446444`.
