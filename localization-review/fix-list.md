# Localization fix list

Audit of 2026-12-28. Nothing was changed; this is the list of what to fix.

## How this was checked

- **Scripted checks, every string:** 128,405 translations across 35 locales.
- **Model review, sample only:** `gpt-6-luna` read 1,400 translations (1.1% of the total). Strings outside the sample have not been reviewed for meaning.
- Findings are machine judgements. Confirm each before changing it.
- `fix-list.json` beside this file lists every item.

## Summary

| Check | Translations | Distinct strings |
| --- | ---: | ---: |
| Left in English or wrong script | 7,662 | 555 |
| Model review: high | 110 | |
| Model review: medium | 13 | |
| Model review: low | 47 | |

## Model review findings

| Severity | Locale | Key | English | Now | Problem | Suggested |
| --- | --- | --- | --- | --- | --- | --- |
| high | ar | `interface.couch_seats_b9cc42cf` | `Couch seats` | `Couch seats` | The Arabic entry is still in English. | `مقاعد اللعب على الأريكة` |
| high | ar | `interface.delete_all_candidates_d4500b31` | `Delete all candidates` | `Delete all candidates` | The Arabic entry is still in English. | `احذف جميع العناصر المرشحة` |
| high | ar | `interface.genre_rule_ccbb57de` | `Genre rule` | `Genre rule` | The Arabic entry is still in English. | `قاعدة النوع` |
| high | ar | `interface.leave_off_to_review_releases_you_1194298b` | `Leave off to review releases yourself before anything is downloaded.` | `Leave off to review releases yourself before anything is downloaded.` | The Arabic entry is still in English. | `اترك هذا الخيار معطّلًا لمراجعة الإصدارات بنفسك قبل تنزيل أي شيء.` |
| high | ar | `interface.playnite_imported_04db8854` | `Playnite · imported` | `Playnite · imported` | The status word “imported” is still in English. | `Playnite · تم الاستيراد` |
| high | ar | `interface.removes_the_original_files_once__ec3d8803` | `Removes the original files once the copy is verified. Across disks this is copy, verify, t…` | `Removes the original files once the copy is verified. Across disks this is copy, verify, t…` | The Arabic entry is still in English. | `يحذف الملفات الأصلية بعد التحقق من النسخة. عند النقل بين الأقراص، تُنسخ الملفات ثم يُتحقق …` |
| high | ar | `interface.rules_and_model_disagree_82e625f4` | `Rules and model disagree` | `Rules and model disagree` | The Arabic entry is still in English. | `القواعد والنموذج غير متوافقين` |
| high | ar | `interface.share_of_the_backlog_cleared_thi_29e699f9` | `Share of the backlog cleared this month` | `Share of the backlog cleared this month` | The Arabic entry is still in English. | `نسبة الألعاب المتراكمة التي أُنجزت هذا الشهر` |
| high | de | `interface.filter_owned_provider_games_ccdbcbda` | `Filter owned {provider} games` | `Filter owned {provider} games` | The German value is still in English. | `Eigene Spiele von {provider} filtern` |
| high | de | `interface.igdb_has_no_time_to_beat_for_thi_a583d092` | `IGDB has no Time to Beat for this game, so only the countdown is shown.` | `IGDB has no Time to Beat for this game, so only the countdown is shown.` | The German value is still in English. | `IGDB hat für dieses Spiel keine Angaben zur Spieldauer, daher wird nur der Countdown angez…` |
| high | de | `interface.local_model_confidence_fd692af9` | `Local model confidence (%)` | `Local model confidence (%)` | The German value is still in English. | `Konfidenz des lokalen Modells (%)` |
| high | de | `interface.most_played_0d5177a9` | `Most played` | `Most played` | The German value is still in English. | `Am häufigsten gespielt` |
| high | de | `interface.no_new_play_time_found_0c758b53` | `No new play time found.` | `No new play time found.` | The German value is still in English. | `Keine neue Spielzeit gefunden.` |
| high | de | `interface.no_play_sessions_yet_start_a_tim_96c9f6d7` | `No play sessions yet. Start a timer on a game you are playing, or add the time on its page…` | `No play sessions yet. Start a timer on a game you are playing, or add the time on its page…` | The German value is still in English. | `Noch keine Spielsitzungen. Starte einen Timer für ein Spiel, das du gerade spielst, oder t…` |
| high | de | `interface.no_verified_label_to_send_93cb6979` | `No verified label to send.` | `No verified label to send.` | The German value is still in English. | `Kein verifiziertes Label zum Senden.` |
| high | de | `interface.notify_me_33a8c85a` | `Notify me` | `Notify me` | The German value is still in English. | `Mich benachrichtigen` |
| high | de | `interface.only_show_what_is_not_configured_e2c82bc3` | `Only show what is not configured yet` | `Only show what is not configured yet` | The German value is still in English. | `Nur anzeigen, was noch nicht konfiguriert ist` |
| high | de | `interface.read_speed_limit_48732c5d` | `Read speed limit` | `Read speed limit` | The German value is still in English. | `Lesegeschwindigkeitsbegrenzung` |
| high | de | `interface.swap_secret_picks_0fdb8a74` | `Swap secret picks` | `Swap secret picks` | The German value is still in English. | `Geheime Tipps tauschen` |
| high | de | `interface.to_beat_the_backlog_9b9f2464` | `to beat the backlog` | `to beat the backlog` | The German value is still in English. | `um den Rückstand aufzuholen` |
| high | de | `interface.wishlist_imported_147c7b2a` | `Wishlist imported` | `Wishlist imported` | The German value is still in English. | `Wunschliste importiert` |
| high | es | `interface.filter_owned_provider_games_ccdbcbda` | `Filter owned {provider} games` | `Filter owned {provider} games` | The Spanish value is still in English. | `Filtrar los juegos que tienes en {provider}` |
| high | es | `interface.igdb_has_no_time_to_beat_for_thi_a583d092` | `IGDB has no Time to Beat for this game, so only the countdown is shown.` | `IGDB has no Time to Beat for this game, so only the countdown is shown.` | The Spanish value is still in English. | `IGDB no indica cuánto se tarda en completar este juego, así que solo se muestra la cuenta …` |
| high | es | `interface.local_model_confidence_fd692af9` | `Local model confidence (%)` | `Local model confidence (%)` | The Spanish value is still in English. | `Confianza del modelo local (%)` |
| high | es | `interface.most_played_0d5177a9` | `Most played` | `Most played` | The Spanish value is still in English. | `Más jugados` |
| high | es | `interface.no_new_play_time_found_0c758b53` | `No new play time found.` | `No new play time found.` | The Spanish value is still in English. | `No se ha encontrado tiempo de juego nuevo.` |
| high | es | `interface.no_play_sessions_yet_start_a_tim_96c9f6d7` | `No play sessions yet. Start a timer on a game you are playing, or add the time on its page…` | `No play sessions yet. Start a timer on a game you are playing, or add the time on its page…` | The Spanish value is still in English. | `Aún no hay sesiones de juego. Inicia un temporizador para un juego que estés jugando o aña…` |
| high | es | `interface.no_verified_label_to_send_93cb6979` | `No verified label to send.` | `No verified label to send.` | The Spanish value is still in English. | `No hay ninguna etiqueta verificada que enviar.` |
| high | es | `interface.notify_me_33a8c85a` | `Notify me` | `Notify me` | The Spanish value is still in English. | `Avísame` |
| high | es | `interface.only_show_what_is_not_configured_e2c82bc3` | `Only show what is not configured yet` | `Only show what is not configured yet` | The Spanish value is still in English. | `Mostrar solo lo que aún no está configurado` |
| high | es | `interface.read_speed_limit_48732c5d` | `Read speed limit` | `Read speed limit` | The Spanish value is still in English. | `Límite de velocidad de lectura` |
| high | es | `interface.swap_secret_picks_0fdb8a74` | `Swap secret picks` | `Swap secret picks` | The Spanish value is still in English. | `Intercambiar selecciones secretas` |
| high | es | `interface.to_beat_the_backlog_9b9f2464` | `to beat the backlog` | `to beat the backlog` | The Spanish value is still in English. | `para ponerte al día con los juegos pendientes` |
| high | es | `interface.wishlist_imported_147c7b2a` | `Wishlist imported` | `Wishlist imported` | The Spanish value is still in English. | `Lista de deseos importada` |
| high | es-419 | `interface.a_release_matches_when_every_con_2b7c5d8b` | `A release matches when every condition field is satisfied. Conditions on the same field ar…` | `A release matches when every condition field is satisfied. Conditions on the same field ar…` | The sentence is left in English. | `Un lanzamiento coincide cuando se cumplen las condiciones de todos los campos. Las condici…` |
| high | es-419 | `interface.active_learning_5330b383` | `Active learning` | `Active learning` | The label is left in English. | `Aprendizaje activo` |
| high | es-419 | `interface.couldn_t_load_this_game_3d903fff` | `Couldn't load this game` | `Couldn't load this game` | The sentence is left in English. | `No se pudo cargar este juego` |
| high | es-419 | `interface.delete_tag_5b3fe0de` | `Delete tag` | `Delete tag` | The label is left in English. | `Eliminar etiqueta` |
| high | es-419 | `interface.monthly_finisher_f410831e` | `Monthly Finisher` | `Monthly Finisher` | The label is left in English. | `Finalizador mensual` |
| high | es-419 | `interface.nothing_waiting_for_review_fde0a6c8` | `Nothing waiting for review.` | `Nothing waiting for review.` | The sentence is left in English. | `No hay nada pendiente de revisión.` |
| high | es-419 | `interface.paste_their_sealed_pick_919b475d` | `Paste their sealed pick` | `Paste their sealed pick` | The instruction is left in English. | `Pega su elección sellada` |
| high | es-419 | `interface.pick_games_from_your_library_95a9eea7` | `Pick games from your library.` | `Pick games from your library.` | The sentence is left in English. | `Elige juegos de tu biblioteca.` |
| high | es-419 | `interface.same_franchise_8853a230` | `Same franchise` | `Same franchise` | The label is left in English. | `Misma franquicia` |
| high | fr | `interface.a_release_matches_when_every_con_2b7c5d8b` | `A release matches when every condition field is satisfied. Conditions on the same field ar…` | `A release matches when every condition field is satisfied. Conditions on the same field ar…` | The sentence is left in English. | `Une version correspond lorsque toutes les conditions des champs sont remplies. Les conditi…` |
| high | fr | `interface.active_learning_5330b383` | `Active learning` | `Active learning` | The label is left in English. | `Apprentissage actif` |
| high | fr | `interface.couldn_t_load_this_game_3d903fff` | `Couldn't load this game` | `Couldn't load this game` | The sentence is left in English. | `Impossible de charger ce jeu` |
| high | fr | `interface.delete_tag_5b3fe0de` | `Delete tag` | `Delete tag` | The label is left in English. | `Supprimer l’étiquette` |
| high | fr | `interface.monthly_finisher_f410831e` | `Monthly Finisher` | `Monthly Finisher` | The label is left in English. | `Finisseur du mois` |
| high | fr | `interface.nothing_waiting_for_review_fde0a6c8` | `Nothing waiting for review.` | `Nothing waiting for review.` | The sentence is left in English. | `Aucun élément en attente de révision.` |
| high | fr | `interface.paste_their_sealed_pick_919b475d` | `Paste their sealed pick` | `Paste their sealed pick` | The instruction is left in English. | `Collez son choix scellé` |
| high | fr | `interface.pick_games_from_your_library_95a9eea7` | `Pick games from your library.` | `Pick games from your library.` | The sentence is left in English. | `Choisissez des jeux dans votre bibliothèque.` |
| high | fr | `interface.same_franchise_8853a230` | `Same franchise` | `Same franchise` | The label is left in English. | `Même franchise` |
| high | fr-CA | `interface.a_release_matches_when_every_con_2b7c5d8b` | `A release matches when every condition field is satisfied. Conditions on the same field ar…` | `A release matches when every condition field is satisfied. Conditions on the same field ar…` | The sentence is left in English. | `Une version correspond lorsque toutes les conditions des champs sont remplies. Les conditi…` |
| high | fr-CA | `interface.active_learning_5330b383` | `Active learning` | `Active learning` | The label is left in English. | `Apprentissage actif` |
| high | fr-CA | `interface.couldn_t_load_this_game_3d903fff` | `Couldn't load this game` | `Couldn't load this game` | The sentence is left in English. | `Impossible de charger ce jeu` |
| high | fr-CA | `interface.delete_tag_5b3fe0de` | `Delete tag` | `Delete tag` | The label is left in English. | `Supprimer l’étiquette` |
| high | fr-CA | `interface.monthly_finisher_f410831e` | `Monthly Finisher` | `Monthly Finisher` | The label is left in English. | `Finisseur du mois` |
| high | fr-CA | `interface.nothing_waiting_for_review_fde0a6c8` | `Nothing waiting for review.` | `Nothing waiting for review.` | The sentence is left in English. | `Aucun élément en attente de révision.` |
| high | fr-CA | `interface.paste_their_sealed_pick_919b475d` | `Paste their sealed pick` | `Paste their sealed pick` | The instruction is left in English. | `Collez son choix scellé` |
| high | fr-CA | `interface.pick_games_from_your_library_95a9eea7` | `Pick games from your library.` | `Pick games from your library.` | The sentence is left in English. | `Choisissez des jeux dans votre bibliothèque.` |
| high | fr-CA | `interface.same_franchise_8853a230` | `Same franchise` | `Same franchise` | The label is left in English. | `Même franchise` |
| high | hi | `interface.by_platform_d794a89f` | `By platform` | `By platform` | This text is still in English. | `प्लेटफ़ॉर्म के अनुसार` |
| high | hi | `interface.connected_account_d61e1a4f` | `Connected account:` | `Connected account:` | This text is still in English. | `कनेक्ट किया गया खाता:` |
| high | hi | `interface.could_not_load_the_history_dbf4785c` | `Could not load the history.` | `Could not load the history.` | This text is still in English. | `इतिहास लोड नहीं किया जा सका।` |
| high | hi | `interface.could_not_run_the_checks_cdfb8686` | `Could not run the checks` | `Could not run the checks` | This text is still in English. | `जाँचें नहीं चलाई जा सकीं` |
| high | hi | `interface.download_automatically_e34deb24` | `Download automatically` | `Download automatically` | This text is still in English. | `स्वचालित रूप से डाउनलोड करें` |
| high | hi | `interface.environment_variable_unset_it_to_e9ad7c03` | `environment variable. Unset it to change this here.` | `environment variable. Unset it to change this here.` | This text is still in English. | `पर्यावरण चर। इसे यहाँ बदलने के लिए इसका मान हटाएँ।` |
| high | hi | `interface.import_selected_6f98c605` | `Import selected (` | `Import selected (` | This text is still in English. | `चयनित आयात करें (` |
| high | hi | `interface.no_timed_sessions_in_this_range_bd690ad8` | `No timed sessions in this range.` | `No timed sessions in this range.` | This text is still in English. | `इस अवधि में कोई समयबद्ध सत्र नहीं हैं।` |
| high | hi | `interface.send_me_notifications_outside_th_ebdd5784` | `Send me notifications outside the app` | `Send me notifications outside the app` | This text is still in English. | `ऐप के बाहर भी मुझे सूचनाएँ भेजें` |
| high | id | `interface.by_platform_d794a89f` | `By platform` | `By platform` | This text is still in English. | `Berdasarkan platform` |
| high | id | `interface.connected_account_d61e1a4f` | `Connected account:` | `Connected account:` | This text is still in English. | `Akun terhubung:` |
| high | id | `interface.could_not_load_the_history_dbf4785c` | `Could not load the history.` | `Could not load the history.` | This text is still in English. | `Riwayat tidak dapat dimuat.` |
| high | id | `interface.could_not_run_the_checks_cdfb8686` | `Could not run the checks` | `Could not run the checks` | This text is still in English. | `Pemeriksaan tidak dapat dijalankan` |
| high | id | `interface.download_automatically_e34deb24` | `Download automatically` | `Download automatically` | This text is still in English. | `Unduh secara otomatis` |
| high | id | `interface.environment_variable_unset_it_to_e9ad7c03` | `environment variable. Unset it to change this here.` | `environment variable. Unset it to change this here.` | This text is still in English. | `variabel lingkungan. Hapus nilainya untuk mengubahnya di sini.` |
| high | id | `interface.import_selected_6f98c605` | `Import selected (` | `Import selected (` | This text is still in English. | `Impor yang dipilih (` |
| high | id | `interface.no_timed_sessions_in_this_range_bd690ad8` | `No timed sessions in this range.` | `No timed sessions in this range.` | This text is still in English. | `Tidak ada sesi berdurasi dalam rentang ini.` |
| high | id | `interface.send_me_notifications_outside_th_ebdd5784` | `Send me notifications outside the app` | `Send me notifications outside the app` | This text is still in English. | `Kirimkan notifikasi kepada saya di luar aplikasi` |
| high | ja | `interface.all_tags_419dba15` | `All Tags` | `All Tags` | The translation is left in English. | `すべてのタグ` |
| high | ja | `interface.any_length_16fbc937` | `Any length` | `Any length` | The translation is left in English. | `長さを問わない` |
| high | ja | `interface.check_links_87edb26e` | `Check links` | `Check links` | The translation is left in English. | `リンクを確認` |
| high | ja | `interface.choose_a_questarrng_library_export_s_770b0a36` | `Choose a QuestarrNG library export smaller than 4 MB.` | `Choose a QuestarrNG library export smaller than 4 MB.` | The translation is left in English. | `4 MB未満のQuestarrNGライブラリエクスポートを選択してください。` |
| high | ja | `interface.could_not_complete_the_provider__43bb8f79` | `Could not complete the {provider} library request. Try again.` | `Could not complete the {provider} library request. Try again.` | The translation is left in English. | `{provider}のライブラリリクエストを完了できませんでした。もう一度お試しください。` |
| high | ja | `interface.edit_rules_1332964a` | `Edit rules` | `Edit rules` | The translation is left in English. | `ルールを編集` |
| high | ja | `interface.estimated_steam_and_imported_ses_7e8f9d4c` | `Estimated Steam and imported sessions are left out: they do not say how long one sitting l…` | `Estimated Steam and imported sessions are left out: they do not say how long one sitting l…` | The translation is left in English. | `Steamの推定セッションとインポートしたセッションは除外されます。1回のプレイ時間が分からないためです。` |
| high | ja | `interface.games_are_1ba80186` | `games are` | `games are` | The translation is left in English. | `ゲームは` |
| high | ja | `interface.gog_username_8d47516c` | `GOG username` | `GOG username` | The translation is left in English. | `GOGのユーザー名` |
| high | ja | `interface.the_original_files_in_the_root_f_c4835a8c` | `The original files in the root folder will be deleted after the move.` | `The original files in the root folder will be deleted after the move.` | The translation is left in English. | `移動後、ルートフォルダー内の元のファイルは削除されます。` |
| high | ja | `interface.trust_reasons_4e05e3d8` | `Trust reasons` | `Trust reasons` | The translation is left in English. | `信頼の理由` |
| high | ko | `interface.all_tags_419dba15` | `All Tags` | `All Tags` | The translation is left in English. | `모든 태그` |
| high | ko | `interface.any_length_16fbc937` | `Any length` | `Any length` | The translation is left in English. | `길이 제한 없음` |
| high | ko | `interface.check_links_87edb26e` | `Check links` | `Check links` | The translation is left in English. | `링크 확인` |
| high | ko | `interface.choose_a_questarrng_library_export_s_770b0a36` | `Choose a QuestarrNG library export smaller than 4 MB.` | `Choose a QuestarrNG library export smaller than 4 MB.` | The translation is left in English. | `4MB 미만의 QuestarrNG 라이브러리 내보내기 파일을 선택하세요.` |
| high | ko | `interface.could_not_complete_the_provider__43bb8f79` | `Could not complete the {provider} library request. Try again.` | `Could not complete the {provider} library request. Try again.` | The translation is left in English. | `{provider} 라이브러리 요청을 완료할 수 없습니다. 다시 시도하세요.` |
| high | ko | `interface.edit_rules_1332964a` | `Edit rules` | `Edit rules` | The translation is left in English. | `규칙 수정` |
| high | ko | `interface.estimated_steam_and_imported_ses_7e8f9d4c` | `Estimated Steam and imported sessions are left out: they do not say how long one sitting l…` | `Estimated Steam and imported sessions are left out: they do not say how long one sitting l…` | The translation is left in English. | `Steam 추정 세션과 가져온 세션은 제외됩니다. 한 번 플레이한 시간이 얼마나 되는지 알 수 없기 때문입니다.` |
| high | ko | `interface.games_are_1ba80186` | `games are` | `games are` | The translation is left in English. | `게임은` |
| high | ko | `interface.gog_username_8d47516c` | `GOG username` | `GOG username` | The translation is left in English. | `GOG 사용자 이름` |
| high | ko | `interface.the_original_files_in_the_root_f_c4835a8c` | `The original files in the root folder will be deleted after the move.` | `The original files in the root folder will be deleted after the move.` | The translation is left in English. | `이동 후 루트 폴더의 원본 파일이 삭제됩니다.` |
| high | ko | `interface.trust_reasons_4e05e3d8` | `Trust reasons` | `Trust reasons` | The translation is left in English. | `신뢰 이유` |
| high | pt-BR | `interface.certificate_and_key_paths_cannot_be__23a350b7` | `Certificate and key paths cannot be empty` | `Certificate and key paths cannot be empty` | The translation is left entirely in English. | `Os caminhos do certificado e da chave não podem estar vazios` |
| high | pt-BR | `interface.could_not_keep_this_status_148cf46e` | `Could not keep this status` | `Could not keep this status` | The translation is left entirely in English. | `Não foi possível manter este status` |
| high | pt-BR | `interface.hoster_domain_a7dee858` | `Hoster domain` | `Hoster domain` | The translation is left entirely in English. | `Domínio do serviço de hospedagem` |
| high | pt-BR | `interface.reject_matching_releases_7d24acc5` | `Reject matching releases` | `Reject matching releases` | The translation is left entirely in English. | `Rejeitar lançamentos correspondentes` |
| high | pt-BR | `interface.report_copied_dfdd3729` | `Report copied` | `Report copied` | The translation is left entirely in English. | `Relatório copiado` |
| high | pt-BR | `interface.share_of_the_backlog_cleared_thi_29e699f9` | `Share of the backlog cleared this month` | `Share of the backlog cleared this month` | The translation is left entirely in English. | `Parcela da lista de jogos pendentes concluída neste mês` |
| high | pt-BR | `interface.the_last_restore_failed_8cd702e3` | `The last restore failed` | `The last restore failed` | The translation is left entirely in English. | `A última restauração falhou` |
| high | pt-BR | `interface.this_release_was_already_downloa_2417445b` | `This release was already downloaded for this game` | `This release was already downloaded for this game` | The translation is left entirely in English. | `Este lançamento já foi baixado para este jogo` |
| high | pt-BR | `interface.to_group_games_by_platform_e3ba16db` | `/ to group games by platform.` | `/ to group games by platform.` | The translation is left entirely in English. | `/ para agrupar os jogos por plataforma` |
| medium | bn | `interface.downloads_sent_count_to_downloader_b84ab382` | `Downloads sent: {count} to {downloaderName}` | `{downloaderName}-এ পাঠানো হয়েছে: {count}টি ডাউনলোড` | The destination is conveyed, but the number lacks the English “to” relation. | `{count}টি ডাউনলোড {downloaderName}-এ পাঠানো হয়েছে` |
| medium | de | `interface.choose_which_games_are_hidden_by_d_a4754949` | `Choose which games are hidden by default in your library` | `Lege fest, welche Spiele standardmäßig in deiner Bibliothek ausgeblendet werden` | “Lege fest” is incorrectly inflected in this imperative sentence. | `Lege fest, welche Spiele standardmäßig in deiner Bibliothek ausgeblendet werden` |
| medium | fr | `interface.no_root_folders_configured_yet_a9ad4b6b` | `No root folders configured yet` | `Pas encore de dossiers root configurés` | “Root” is left in English in this folder setting. | `Pas encore de dossiers racine configurés` |
| medium | fr-CA | `interface.no_root_folders_configured_yet_a9ad4b6b` | `No root folders configured yet` | `Pas encore de dossiers root configurés` | “Root” is left in English in this folder setting. | `Pas encore de dossiers racine configurés` |
| medium | hi | `interface.default_is_3_to_be_conservative_44697800` | `Default is 3 to be conservative.` | `डिफ़ॉल्ट 3 रूढ़िवादी होने के लिए है।` | “रूढ़िवादी” means conservative in a political or social sense here. | `सावधानी बरतने के लिए डिफ़ॉल्ट मान 3 है।` |
| medium | hi | `interface.default_sort_order_29fbe456` | `Default Sort Order` | `डिफ़ॉल्ट क्रम` | “क्रम” omits sorting and does not clearly mean sort order. | `डिफ़ॉल्ट सॉर्ट क्रम` |
| medium | id | `interface.file_transfer_d442617a` | `File transfer` | `Transfer file` | This means “transfer file,” a command, rather than the noun “file transfer.” | `Transfer berkas` |
| medium | id | `interface.filter_games_adc0d742` | `Filter games...` | `Filter game…` | The singular imperative asks to filter one game, while the source refers to games. | `Filter game-game…` |
| medium | it | `interface.failed_to_delete_journal_entry_c7f9c547` | `Failed to delete journal entry` | `Impossibile eliminare la nota dal diario` | “Nota” means a note, while “journal entry” here is a diary entry. | `Impossibile eliminare la voce del diario` |
| medium | ms | `interface.any_genre_b8b06582` | `Any genre` | `Semua genre` | “Semua genre” means “all genres,” rather than the filter option “any genre.” | `Mana-mana genre` |
| medium | ms | `interface.overview_total_games_rating_comple_096f3367` | `Overview (Total Games, Rating, Completion)` | `Gambaran keseluruhan (Jumlah permainan, penilaian, penamatan)` | “Penamatan” means termination, not game completion. | `Gambaran keseluruhan (Jumlah permainan, penilaian, penyelesaian)` |
| medium | pl | `service.realdebrid_add_failed` | `Could not add this magnet to Real-Debrid.` | `Nie udało się dodać tego linku magnet do Real-Debrid.` | The borrowed term needs the Polish compound form with a hyphen. | `Nie udało się dodać tego linku magnetycznego do Real-Debrid.` |
| medium | uk | `interface.verified_file_types_d9050498` | `Verified file types` | `Типи файлів для перевірки` | This says file types to be checked, not file types that have been verified. | `Перевірені типи файлів` |
| low | ja | `interface.failed_to_delete_journal_entry_c7f9c547` | `Failed to delete journal entry` | `プレイ日記を削除できませんでした` | “プレイ日記” narrows “journal” to a gameplay diary. | `日誌のエントリーを削除できませんでした` |
| low | ko | `interface.seeders_high_to_low_c3b29f0a` | `Seeders (High to Low)` | `시더 (높은 순)` | “높은 순” means high to low only if the values are understood as counts; “많은 순” is clearer. | `시더 (많은 순)` |
| low | vi | `interface.any_text_field_default_f5343cc0` | `Any text field (default)` | `Any text field (default)` | The field option is left in English in the Vietnamese UI. | `Bất kỳ trường văn bản nào (mặc định)` |
| low | vi | `interface.backup_file_to_restore_47b688f2` | `Backup file to restore` | `Backup file to restore` | The backup prompt is left in English in the Vietnamese UI. | `Tệp sao lưu cần khôi phục` |
| low | vi | `interface.by_weekday_5895017a` | `By weekday` | `By weekday` | The label is left in English in the Vietnamese UI. | `Theo ngày trong tuần` |
| low | vi | `interface.check_protondb_and_steam_deck_co_81953ae7` | `Check ProtonDB and Steam Deck compatibility` | `Check ProtonDB and Steam Deck compatibility` | The compatibility-check label is left in English in the Vietnamese UI. | `Kiểm tra ProtonDB và khả năng tương thích với Steam Deck` |
| low | vi | `interface.credentials_encryption_key_d7abb0d7` | `CREDENTIALS_ENCRYPTION_KEY` | `CREDENTIALS_ENCRYPTION_KEY` | This configuration key is left in English in the Vietnamese UI. | `KHÓA_MÃ_HÓA_THÔNG_TIN_ĐĂNG_NHẬP` |
| low | vi | `interface.download_history_e2cd7e05` | `Download history` | `Download history` | The label is left in English in the Vietnamese UI. | `Lịch sử tải xuống` |
| low | vi | `interface.edit_custom_format_6688d413` | `Edit custom format` | `Edit custom format` | The action label is left in English in the Vietnamese UI. | `Chỉnh sửa định dạng tùy chỉnh` |
| low | vi | `interface.import_finished_with_errors_2faef4d1` | `Import finished with errors` | `Import finished with errors` | The import status is left in English in the Vietnamese UI. | `Nhập dữ liệu hoàn tất nhưng có lỗi` |
| low | vi | `interface.in_this_range_6143668b` | `in this range` | `in this range` | This phrase is left in English in the Vietnamese UI. | `trong phạm vi này` |
| low | vi | `interface.on_one_tv_161e3a6a` | `On one TV` | `On one TV` | The TV option is left in English in the Vietnamese UI. | `Trên một TV` |
| low | vi | `interface.paste_or_file_cc906911` | `Paste or file` | `Paste or file` | The input option is left in English in the Vietnamese UI. | `Dán hoặc chọn tệp` |
| low | vi | `interface.questarr_checks_your_indexers_on_d8bf39eb` | `Questarr checks your indexers on a schedule and flags new releases.` | `Questarr checks your indexers on a schedule and flags new releases.` | The monitoring description is left in English in the Vietnamese UI. | `Questarr kiểm tra các indexer theo lịch và đánh dấu các bản phát hành mới.` |
| low | vi | `interface.set_at_least_one_rule_3612689d` | `Set at least one rule.` | `Set at least one rule.` | The instruction is left in English in the Vietnamese UI. | `Đặt ít nhất một quy tắc.` |
| low | vi | `interface.stale_or_unverified_results_excl_7baf5388` | `stale or unverified results excluded.` | `stale or unverified results excluded.` | The status phrase is left in English in the Vietnamese UI. | `đã loại trừ kết quả cũ hoặc chưa được xác minh.` |
| low | vi | `interface.the_example_quest_bbd4d018` | `The Example Quest` | `The Example Quest` | The title is left in English in the Vietnamese UI. | `Nhiệm vụ ví dụ` |
| low | zh-Hans | `interface.any_text_field_default_f5343cc0` | `Any text field (default)` | `Any text field (default)` | The field option is left in English in the Simplified Chinese UI. | `任意文本字段（默认）` |
| low | zh-Hans | `interface.backup_file_to_restore_47b688f2` | `Backup file to restore` | `Backup file to restore` | The backup prompt is left in English in the Simplified Chinese UI. | `要还原的备份文件` |
| low | zh-Hans | `interface.by_weekday_5895017a` | `By weekday` | `By weekday` | The label is left in English in the Simplified Chinese UI. | `按星期` |
| low | zh-Hans | `interface.check_protondb_and_steam_deck_co_81953ae7` | `Check ProtonDB and Steam Deck compatibility` | `Check ProtonDB and Steam Deck compatibility` | The compatibility-check label is left in English in the Simplified Chinese UI. | `检查 ProtonDB 和 Steam Deck 兼容性` |
| low | zh-Hans | `interface.credentials_encryption_key_d7abb0d7` | `CREDENTIALS_ENCRYPTION_KEY` | `CREDENTIALS_ENCRYPTION_KEY` | This configuration key is left in English in the Simplified Chinese UI. | `凭据加密密钥` |
| low | zh-Hans | `interface.download_history_e2cd7e05` | `Download history` | `Download history` | The label is left in English in the Simplified Chinese UI. | `下载历史` |
| low | zh-Hans | `interface.edit_custom_format_6688d413` | `Edit custom format` | `Edit custom format` | The action label is left in English in the Simplified Chinese UI. | `编辑自定义格式` |
| low | zh-Hans | `interface.import_finished_with_errors_2faef4d1` | `Import finished with errors` | `Import finished with errors` | The import status is left in English in the Simplified Chinese UI. | `导入完成，但出现错误` |
| low | zh-Hans | `interface.in_this_range_6143668b` | `in this range` | `in this range` | This phrase is left in English in the Simplified Chinese UI. | `在此范围内` |
| low | zh-Hans | `interface.on_one_tv_161e3a6a` | `On one TV` | `On one TV` | The TV option is left in English in the Simplified Chinese UI. | `在一台电视上` |
| low | zh-Hans | `interface.paste_or_file_cc906911` | `Paste or file` | `Paste or file` | The input option is left in English in the Simplified Chinese UI. | `粘贴或选择文件` |
| low | zh-Hans | `interface.questarr_checks_your_indexers_on_d8bf39eb` | `Questarr checks your indexers on a schedule and flags new releases.` | `Questarr checks your indexers on a schedule and flags new releases.` | The monitoring description is left in English in the Simplified Chinese UI. | `Questarr 会按计划检查索引器并标记新发布内容。` |
| low | zh-Hans | `interface.set_at_least_one_rule_3612689d` | `Set at least one rule.` | `Set at least one rule.` | The instruction is left in English in the Simplified Chinese UI. | `至少设置一条规则。` |
| low | zh-Hans | `interface.stale_or_unverified_results_excl_7baf5388` | `stale or unverified results excluded.` | `stale or unverified results excluded.` | The status phrase is left in English in the Simplified Chinese UI. | `已排除过时或未经验证的结果。` |
| low | zh-Hans | `interface.the_example_quest_bbd4d018` | `The Example Quest` | `The Example Quest` | The title is left in English in the Simplified Chinese UI. | `示例任务` |
| low | zh-Hant | `interface.any_text_field_default_f5343cc0` | `Any text field (default)` | `Any text field (default)` | The field option is left in English in the Traditional Chinese UI. | `任何文字欄位（預設）` |
| low | zh-Hant | `interface.backup_file_to_restore_47b688f2` | `Backup file to restore` | `Backup file to restore` | The backup prompt is left in English in the Traditional Chinese UI. | `要還原的備份檔案` |
| low | zh-Hant | `interface.by_weekday_5895017a` | `By weekday` | `By weekday` | The label is left in English in the Traditional Chinese UI. | `依星期` |
| low | zh-Hant | `interface.check_protondb_and_steam_deck_co_81953ae7` | `Check ProtonDB and Steam Deck compatibility` | `Check ProtonDB and Steam Deck compatibility` | The compatibility-check label is left in English in the Traditional Chinese UI. | `檢查 ProtonDB 與 Steam Deck 相容性` |
| low | zh-Hant | `interface.credentials_encryption_key_d7abb0d7` | `CREDENTIALS_ENCRYPTION_KEY` | `CREDENTIALS_ENCRYPTION_KEY` | This configuration key is left in English in the Traditional Chinese UI. | `憑證加密金鑰` |
| low | zh-Hant | `interface.download_history_e2cd7e05` | `Download history` | `Download history` | The label is left in English in the Traditional Chinese UI. | `下載歷史` |
| low | zh-Hant | `interface.edit_custom_format_6688d413` | `Edit custom format` | `Edit custom format` | The action label is left in English in the Traditional Chinese UI. | `編輯自訂格式` |
| low | zh-Hant | `interface.import_finished_with_errors_2faef4d1` | `Import finished with errors` | `Import finished with errors` | The import status is left in English in the Traditional Chinese UI. | `匯入完成，但發生錯誤` |
| low | zh-Hant | `interface.in_this_range_6143668b` | `in this range` | `in this range` | This phrase is left in English in the Traditional Chinese UI. | `在此範圍內` |
| low | zh-Hant | `interface.on_one_tv_161e3a6a` | `On one TV` | `On one TV` | The TV option is left in English in the Traditional Chinese UI. | `在一台電視上` |
| low | zh-Hant | `interface.paste_or_file_cc906911` | `Paste or file` | `Paste or file` | The input option is left in English in the Traditional Chinese UI. | `貼上或選擇檔案` |
| low | zh-Hant | `interface.questarr_checks_your_indexers_on_d8bf39eb` | `Questarr checks your indexers on a schedule and flags new releases.` | `Questarr checks your indexers on a schedule and flags new releases.` | The monitoring description is left in English in the Traditional Chinese UI. | `Questarr 會按排程檢查索引器並標記新發行項目。` |
| low | zh-Hant | `interface.set_at_least_one_rule_3612689d` | `Set at least one rule.` | `Set at least one rule.` | The instruction is left in English in the Traditional Chinese UI. | `至少設定一條規則。` |
| low | zh-Hant | `interface.stale_or_unverified_results_excl_7baf5388` | `stale or unverified results excluded.` | `stale or unverified results excluded.` | The status phrase is left in English in the Traditional Chinese UI. | `已排除過時或未經驗證的結果。` |
| low | zh-Hant | `interface.the_example_quest_bbd4d018` | `The Example Quest` | `The Example Quest` | The title is left in English in the Traditional Chinese UI. | `範例任務` |

## Left in English or wrong script

Identical to english, or no characters of the language's script; check, some are names.

By locale: ko 552, ja 552, hi 551, zh-Hant 550, zh-Hans 550, ar 550, vi 542, pt-BR 542, fr 542, fr-CA 542, id 541, es 541, es-419 541, de 541, tr 3, pt-PT 2, nl 2, uz 1, uk 1, th 1, sv 1, ru 1, pl 1, nb 1, ms 1, kk 1, it 1, hu 1, he 1, fa 1, da 1, cs 1, bn 1, bg 1, az 1

| Catalog | Key | English | Locales |
| --- | --- | --- | --- |
| `ui` | `interface.npm_run_db_migrate_a20eced0` | `npm run db:migrate` | ar, az, bg, bn, cs, da, de, es +27 |
| `ui` | `interface.a_backup_holds_your_password_has_f6ec14b5` | `A backup holds your password hashes and sign-in secrets, which is as good as full access t…` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.a_decided_release_under_this_con_a41c9cf1` | `A decided release under this confidence is collected (above 0 up to 100, default 85).` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.a_folder_with_this_name_already__bc45a812` | `A folder with this name already exists in the library. Nothing is overwritten.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.a_game_must_match_every_rule_you_d4ea1e1b` | `A game must match every rule you set. Within a list, any one value is enough.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.a_personal_nexusmods_api_key_let_205f1376` | `A personal NexusMods API key lets game pages show popular and trending mods.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.a_release_matches_when_every_con_2b7c5d8b` | `A release matches when every condition field is satisfied. Conditions on the same field ar…` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.a_romm_outage_never_fails_or_del_b33a205a` | `A RomM outage never fails or delays an import.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.a_short_adventure_up_to_5_hours_dacf385d` | `A short adventure · up to 5 hours` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.a_weekend_quest_up_to_15_hours_6149e401` | `A weekend quest · up to 15 hours` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.about_hours_hours_to_finish_933838aa` | `About {hours} hours to finish` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.accept_sealed_pick_3f152744` | `Accept sealed pick` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.add_a_steam_web_api_key_in_setti_48aa7db9` | `Add a Steam Web API key in Settings to see your achievements here.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.add_all_missing_1070bf77` | `Add all missing (` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.add_all_missing_games_cdfbd179` | `Add all missing games?` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.add_an_openxbl_key_to_follow_you_4e006b68` | `Add an OpenXBL key to follow your Xbox achievements next to your games.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.add_download_links_e5b8149d` | `Add download links` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.add_games_from_your_library_to_f_9bc83d45` | `Add games from your library to fill this collection.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.add_selected_games_to_wanted_53ad2097` | `Add selected games to Wanted?` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.add_your_playstation_npsso_token_88e38938` | `Add your PlayStation NPSSO token to follow your trophies next to your games.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.add_your_retroachievements_usern_f11f9943` | `Add your RetroAchievements username and Web API key to follow your unlocks next to your re…` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.alerts_through_apprise_email_tel_a905d309` | `Alerts through Apprise (email, Telegram, Discord and more).` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.all_the_other_games_of_this_fran_0fc16791` | `All the other games of this franchise are already in your library.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.allow_cloud_suggestions_6e859dee` | `Allow cloud suggestions` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.already_in_this_collection_3e8aacb8` | `already in this collection.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.already_owned_or_in_progress_bf869e1b` | `already owned or in progress,` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.an_update_whose_version_can_t_be_d4c22e6d` | `An update whose version can't be compared with the installed one: it counts towards the up…` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.and_copy_the_64_character_7c93168c` | `and copy the 64-character` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.and_count_more_bdb1ff6a` | `and {count} more` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.and_moves_them_to_the_right_one__cefcb3f4` | `) and moves them to the right one. Nothing moves until you confirm, and an existing folder…` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.and_none_is_configured_those_dow_ca14db38` | `, and none is configured. Those downloads are disabled: add one under Downloaders, or chec…` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.another_game_s_timer_is_already__1f7118b9` | `Another game's timer is already running. Stop it first.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.another_game_s_timer_is_running_66e15dac` | `Another game's timer is running` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.any_game_mode_b7ad1660` | `Any game mode` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.any_text_field_default_f5343cc0` | `Any text field (default)` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.api_key_saved_enter_a_new_one_to_400b18ca` | `API key saved — enter a new one to replace it` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.archive_password_optional_d16d34b5` | `Archive password (optional)` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.ask_the_cloud_model_9dba52c9` | `Ask the cloud model` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.at_the_next_automatic_run_or_now_3a2a1bfa` | `at the next automatic run (or now, if you press Send now), and nothing else. Labels alread…` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.at_this_pace_b5101f6b` | `at this pace` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.auto_download_the_best_scored_re_cd4244a8` | `Auto-download the best-scored release` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.automatic_integrity_check_interv_d99ace64` | `Automatic integrity check interval` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.back_up_every_days_f02c17de` | `Back up every (days)` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.background_jobs_that_keep_questa_983277b2` | `Background jobs that keep Questarr up to date. Run any of them now.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.backlog_cleared_this_month_624394ce` | `Backlog cleared this month` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.backlog_quests_and_medals_c4cbbbda` | `Backlog quests and medals` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.backup_file_to_restore_47b688f2` | `Backup file to restore` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.backup_settings_saved_bb1daeab` | `Backup settings saved` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.below_this_the_local_model_absta_ded71a72` | `Below this the local model abstains and the next layer decides (above 0 up to 100, default…` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.bring_them_back_92bf3722` | `Bring them back` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.bulk_add_finished_added_added_duplic_1a7a95d7` | `Bulk add finished: {added} added, {duplicates} already in your library, {errors} failed.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.by_time_of_day_0607bbfc` | `By time of day` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.can_make_backups_much_larger_c82e82a4` | `Can make backups much larger.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.catalog_is_too_large_21f71c31` | `Catalog is too large` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.certificate_and_key_paths_cannot_be__23a350b7` | `Certificate and key paths cannot be empty` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.change_platform_only_decb1eba` | `Change platform only` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.change_when_you_started_and_stop_f598f494` | `Change when you started and stopped. A session lasts up to 24 hours.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.changes_since_last_good_session_882f38fc` | `Changes since last good session ·` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.check_library_folders_d8e3aa45` | `Check library folders` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.check_linux_compatibility_on_pro_3dae6525` | `Check Linux compatibility on ProtonDB and Steam` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.check_protondb_and_steam_deck_co_81953ae7` | `Check ProtonDB and Steam Deck compatibility` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.check_the_code_and_round_changed_21661c9d` | `Check the code and round. Changed picks cannot be opened.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.check_the_game_and_pasted_setup_29813521` | `Check the game and pasted setup.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.checking_indexers_and_download_c_2a2e8ec8` | `Checking indexers and download clients…` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.checking_saved_game_screenshots_d84d4831` | `Checking saved game screenshots…` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.checking_the_backup_6db5eb36` | `Checking the backup…` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.checks_your_setup_paths_hardlink_f9d323f1` | `Checks your setup (paths, hardlinks, indexers, download clients, tools) and explains how t…` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.choose_a_questarrng_library_export_s_770b0a36` | `Choose a QuestarrNG library export smaller than 4 MB.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.choose_a_valid_questarrng_library_ex_1f955936` | `Choose a valid QuestarrNG library export.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.choose_up_to_100_owned_or_shelve_6650868f` | `Choose up to 100 owned or shelved titles` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.choose_which_field_of_each_feed__39cf141c` | `Choose which field of each feed item is the release title, the page link and, for direct-d…` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.chosen_from_count_matching_game_ee779999` | `Chosen from {count} matching game.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.chosen_from_count_matching_games_9c28781c` | `Chosen from {count} matching games.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.classification_cache_cleared_3607e2f3` | `Classification cache cleared` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.classification_settings_saved_ad9e5bf9` | `Classification settings saved` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.clear_classification_cache_d4295bfc` | `Clear classification cache` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.clipboard_unavailable_on_this_co_4571b776` | `Clipboard unavailable on this connection.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.cloud_only_legacy_253aba96` | `Cloud only (legacy)` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.cloud_suggestion_not_verified_f065d27d` | `Cloud suggestion, not verified:` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.collect_uncertain_releases_0738ab78` | `Collect uncertain releases` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.collection_is_off_see_release_cl_082a5f36` | `Collection is off (see Release classification above).` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.collection_not_found_950a9310` | `Collection not found` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.collection_stops_here_until_you__87d06982` | `Collection stops here until you delete some (100 to 50,000, default 5,000).` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.compare_expansion_costs_dd838603` | `Compare expansion costs` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.compare_with_a_friend_082823ad` | `Compare with a friend` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.consoles_from_the_80s_to_the_200_33361758` | `Consoles from the 80s to the 2000s` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.copied_title_ids_build_and_setup_38dd07ff` | `Copied title, IDs, build and setup for SeerrNG. Notes and saves stay here.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.copy_signing_secret_3a21db4d` | `Copy signing secret` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.copy_the_signing_secret_now_it_i_b7a5440d` | `Copy the signing secret now. It is not shown again.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_check_compatibility_a85253eb` | `Could not check compatibility` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_check_the_links_4c896ff5` | `Could not check the links` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_check_your_library_87733dcd` | `Could not check your library.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_check_your_saved_game__1e856c38` | `Could not check your saved game's screenshots.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_clear_the_cache_5b0f27cb` | `Could not clear the cache` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_complete_the_provider__43bb8f79` | `Could not complete the {provider} library request. Try again.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_copy_the_report_0d2d83e3` | `Could not copy the report` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_copy_the_secret_2e5617f9` | `Could not copy the secret` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_delete_the_backup_6d037a05` | `Could not delete the backup` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_delete_the_collection_ac0f0ebf` | `Could not delete the collection` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_download_the_backup_2baf156c` | `Could not download the backup` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_export_play_sessions_08fcbd24` | `Could not export play sessions` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_finish_46fe1132` | `Could not finish` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_keep_this_status_148cf46e` | `Could not keep this status` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_load_deliveries_7e752517` | `Could not load deliveries.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_load_the_achievements_87841318` | `Could not load the achievements.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_load_the_backlog_quest_dd10eb3e` | `Could not load the backlog quests.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_load_the_backups_f8b68529` | `Could not load the backups.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_load_the_blocklist_1652219b` | `Could not load the blocklist.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_load_the_f9984b4e` | `Could not load the` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_load_the_history_dbf4785c` | `Could not load the history.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_load_the_itch_io_key_s_b47ff599` | `Could not load the itch.io key status.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_load_the_play_time_sta_41aac15e` | `Could not load the play time statistics.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_load_the_playnite_sync_a68d134a` | `Could not load the Playnite sync state.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_load_the_scheduled_tas_e7272937` | `Could not load the scheduled tasks.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_load_the_steam_achieve_770c9aaa` | `Could not load the Steam achievements status.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_load_webhooks_8a79e429` | `Could not load webhooks.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_load_your_library_79d2ab27` | `Could not load your library.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_load_your_library_to_c_93f10660` | `Could not load your library to count matches.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_load_your_screenshots_08622259` | `Could not load your screenshots.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_move_the_games_0db79074` | `Could not move the games` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_preview_catalog_e6b80188` | `Could not preview catalog` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_read_the_feed_check_it_0d040ddd` | `Could not read the feed. Check its URL, then try again.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_run_the_checks_cdfb8686` | `Could not run the checks` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_save_05631be8` | `Could not save` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_save_romm_settings_6b491e32` | `Could not save RomM settings` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_save_settings_9d4d79e5` | `Could not save settings` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_save_the_collection_dac49fdd` | `Could not save the collection` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_save_the_itch_io_api_k_7269ca33` | `Could not save the itch.io API key. Try again.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_scan_the_library_675d1b74` | `Could not scan the library` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_send_the_links_e2747b8d` | `Could not send the links` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_start_8782ecff` | `Could not start` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_start_task_235d71a4` | `Could not start task` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_start_the_backup_3ee0c412` | `Could not start the backup` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_update_playing_status_95d180aa` | `Could not update playing status.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.could_not_update_the_collection_68b91429` | `Could not update the collection` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.couldn_t_load_this_game_3d903fff` | `Couldn't load this game` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.count_games_selected_850a42bc` | `{count} games selected` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.count_snoozed_games_are_resting__d0ebefd2` | `{count} snoozed games are resting for up to 7 days.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.cozy_games_co_op_night_4f734763` | `Cozy games, Co-op night…` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.create_a_collection_to_group_gam_bc632f1f` | `Create a collection to group games, such as “Co-op night” or every highly rated RPG.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.create_one_in_romm_under_profile_5dd6cc4e` | `Create one in RomM under Profile → Client API Tokens (read access to platforms and ROMs, p…` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.credentials_are_already_in_place_c06bef4a` | `Credentials are already in place; fill the fields only to replace them.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.daily_traffic_caps_per_hoster_36d8c2cc` | `Daily traffic caps per hoster` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.decides_whether_a_release_is_the_8354611e` | `Decides whether a release is the game itself or a patch, DLC, crack, demo or soundtrack be…` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.default_for_newer_versions_and_r_877810c9` | `Default for newer versions and repacks. Each game can override it. Download automatically …` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.delete_all_candidates_4801670a` | `Delete all candidates?` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.delete_all_candidates_d4500b31` | `Delete all candidates` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.delete_the_duration_play_session_76f8e687` | `Delete the {duration} play session` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.delete_the_tag_ea02b209` | `Delete the tag “` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.delete_this_backup_1e86ec91` | `Delete this backup?` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.dismiss_setup_wizard_prompt_5aad4979` | `Dismiss setup wizard prompt` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.download_the_best_release_withou_890504e4` | `Download the best release without asking` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.each_game_goes_to_the_library_ro_ce3b1979` | `Each game goes to the library root with your naming pattern. Games that already exist ther…` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.each_person_opens_this_panel_and_f50a1ff5` | `Each person opens this panel and keeps it open for one round. Exchange the three codes in …` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.edit_custom_format_6688d413` | `Edit custom format` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.enter_prices_from_the_same_store_740a059a` | `Enter prices from the same store and region. Only tick confirmed bundle contents.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.environment_variable_and_is_9ed1ed45` | `environment variable and is` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.environment_variable_unset_it_to_e9ad7c03` | `environment variable. Unset it to change this here.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.epic_has_no_public_wishlist_so_c_83b3b9f4` | `Epic has no public wishlist, so copy the titles from your Epic wishlist page.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.estimated_from_the_growth_of_you_c1af093e` | `Estimated from the growth of your Steam play time between two syncs` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.estimated_from_the_total_play_ti_de0d8d0c` | `Estimated from the total play time Steam already held before tracking` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.estimated_from_the_total_play_ti_dfc72dda` | `Estimated from the total play time Playnite already held` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.estimated_sessions_count_in_your_d53c6893` | `Estimated sessions count in your totals but not in the longest session or the streaks. Tim…` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.estimated_steam_and_imported_ses_7e8f9d4c` | `Estimated Steam and imported sessions are left out: they do not say how long one sitting l…` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.every_6_hours_games_in_your_wish_38911ffa` | `Every 6 hours, games in your wishlist that RomM already has become owned. Games are matche…` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.everything_in_your_library_and_s_294342fe` | `Everything in your library and settings is replaced by the backup, and sign-ins may stop w…` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.failed_to_add_games_2ca46a85` | `Failed to add games` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.failed_to_add_selected_games_b875e5bc` | `Failed to add selected games` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.failed_to_add_the_session_25f88ce9` | `Failed to add the session` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.failed_to_clear_the_blocklist_28bb92a2` | `Failed to clear the blocklist` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.failed_to_delete_play_session_f30c2b4e` | `Failed to delete play session` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.failed_to_delete_the_session_741116a7` | `Failed to delete the session` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.failed_to_export_game_library_4b336e3a` | `Failed to export game library` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.failed_to_import_game_library_69bc6263` | `Failed to import game library` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.failed_to_preview_game_library_impor_a9fa82d7` | `Failed to preview game library import` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.failed_to_remove_the_release_625a2635` | `Failed to remove the release` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.failed_to_save_the_goal_5845d5b0` | `Failed to save the goal` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.failed_to_save_the_mapping_df485533` | `Failed to save the mapping` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.failed_to_save_the_upgrade_polic_5f3d5ab9` | `Failed to save the upgrade policy` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.failed_to_start_the_timer_cdfde26f` | `Failed to start the timer` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.failed_to_stop_the_timer_97dba355` | `Failed to stop the timer` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.field_mapping_saved_it_applies_f_26bfa164` | `Field mapping saved. It applies from the next refresh.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.fill_missing_game_details_from_igdb__21c3c8df` | `Fill missing game details from IGDB. Existing metadata is preserved unless you enable over…` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.filter_by_release_game_or_indexe_d18b176f` | `Filter by release, game or indexer` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.filter_owned_provider_games_7a347db4` | `Filter owned {provider} games…` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.filter_owned_provider_games_ccdbcbda` | `Filter owned {provider} games` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.filter_the_blocklist_d5081559` | `Filter the blocklist` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.find_lowest_total_94253746` | `Find lowest total` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.finds_games_stored_in_the_wrong__42e87a06` | `Finds games stored in the wrong RomM folder (for example a Switch 2 game in` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.finish_setting_up_questarr_with__da1de1ce` | `Finish setting up Questarr with a few questions.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.fix_misplaced_platform_folders_2ca6a660` | `Fix misplaced platform folders` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.fix_the_pattern_to_see_a_preview_099858d8` | `Fix the pattern to see a preview.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.folder_works_without_the_api_bel_aa046f31` | `folder. Works without the API below.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.for_automatic_upgrades_replace_t_0116a3f2` | `For automatic upgrades, replace the installed release when it falls below the score cutoff…` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.for_qbittorrent_5_2_0_web_api_2_14_1_f59cbb0f` | `For qBittorrent 5.2.0 / Web API 2.14.1+. When enabled, the Password field is treated as th…` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.forgot_your_password_cb816dfb` | `Forgot your password?` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.from_this_franchise_will_be_adde_ab7b05a2` | `from this franchise will be added to your wishlist. Games already in your library, wishlis…` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.from_your_library_this_action_ca_3609791a` | `from your library. This action cannot be undone.` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.game_mode_rule_001b0330` | `Game mode rule` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |
| `ui` | `interface.game_night_count_setups_fit_aler_e02c3a56` | `Game night · {count} setups fit · {alerts} worth revisiting` | ar, de, es, es-419, fr, fr-CA, hi, id +6 |

355 more strings are in `fix-list.json`.
