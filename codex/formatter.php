<?php
/**
 * Plugin Name: WordPress Formatter
 * Description: 英字・記号・数字とJSON辞書による表記統一。ブロック／クラシック両エディター対応。
 * Version: 0.1.1
 * Requires at least: 6.6
 * Requires PHP: 7.4
 * License: GPL-2.0-or-later
 */
if (!defined('ABSPATH')) { exit; }
function wpf_dictionary() {
    return get_option('wpf_dictionary', file_get_contents(__DIR__ . '/data/dictionary.json'));
}
add_action('admin_menu', function () {
    add_options_page('Formatter 辞書', 'Formatter 辞書', 'manage_options', 'wpf-dictionary', 'wpf_settings');
});
function wpf_settings() {
    if (!current_user_can('manage_options')) { return; }
    $message = '';
    if (isset($_POST['wpf_dictionary'])) {
        check_admin_referer('wpf_dictionary');
        $raw = wp_unslash($_POST['wpf_dictionary']);
        $rows = json_decode($raw, true);
        $valid = is_array($rows) && array_keys($rows) === range(0, count($rows) - 1);
        if ($rows === array()) { $valid = true; }
        $seen = array();
        if ($valid) {
            foreach ($rows as $row) {
                if (!is_array($row) || !isset($row['variant'], $row['preferred']) || !is_string($row['variant']) || !is_string($row['preferred']) || trim($row['variant']) === '' || trim($row['preferred']) === '' || in_array($row['variant'], $seen, true) || (isset($row['note']) && !is_string($row['note']))) { $valid = false; break; }
                $seen[] = $row['variant'];
            }
        }
        if ($valid) {
            foreach ($rows as $a) {
                foreach ($rows as $b) {
                    if ($a['variant'] !== $a['preferred'] && strpos($a['preferred'], $b['variant']) !== false && strpos($a['preferred'], $b['preferred']) === false) { $valid = false; }
                }
            }
        }
        if ($valid) { update_option('wpf_dictionary', wp_json_encode($rows, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT)); $message = '辞書を保存しました。'; }
        else { $message = '保存できません。JSONの形式・空欄・重複・置換の連鎖を確認してください。'; }
    }
    echo '<div class="wrap"><h1>Formatter 辞書</h1><p>' . esc_html($message) . '</p><p>variant（ゆれ表記）、preferred（推奨表記）、note（任意）を指定します。投稿編集画面は保存後に再読み込みしてください。</p><form method="post">';
    wp_nonce_field('wpf_dictionary');
    echo '<p><label>JSONファイルを読み込む <input type="file" id="wpf-import" accept=".json,application/json"></label> <button type="button" class="button" id="wpf-export">JSONを書き出す</button></p><textarea aria-label="JSON辞書" id="wpf-json" name="wpf_dictionary" rows="20" class="large-text code">' . esc_textarea(wpf_dictionary()) . '</textarea>';
    submit_button(); echo '</form></div>';
    wp_enqueue_script('wpf-settings', plugins_url('assets/settings.js', __FILE__), array(), '0.1.1', true);
}
add_action('add_meta_boxes', function ($type) {
    if (post_type_supports($type, 'editor')) add_meta_box('wpf-panel', 'WordPress Formatter', function () { echo '<div id="wpf-classic"></div>'; }, $type, 'side', 'default', array('__back_compat_meta_box' => true));
});
add_action('admin_enqueue_scripts', function ($hook) {
    if (!in_array($hook, array('post.php', 'post-new.php'), true)) return;
    $screen = get_current_screen();
    if (!$screen || !post_type_supports($screen->post_type, 'editor')) return;
    $block = $screen->is_block_editor();
    wp_enqueue_script('wpf-core', plugins_url('assets/formatter.js', __FILE__), array(), '0.1.1', true);
    $deps = $block ? array('wpf-core', 'wp-data', 'wp-element', 'wp-plugins', 'wp-editor', 'wp-blocks') : array('wpf-core');
    wp_enqueue_script('wpf-editor', plugins_url('assets/editor.js', __FILE__), $deps, '0.1.1', true);
    wp_add_inline_script('wpf-editor', 'window.WPFConfig = ' . wp_json_encode(array('block' => $block, 'dictionary' => json_decode(wpf_dictionary(), true))) . ';', 'before');
    wp_enqueue_style('wpf', plugins_url('assets/editor.css', __FILE__), array(), '0.1.1');
});
