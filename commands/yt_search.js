const Sentry = require('@sentry/node');
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { Ytdl, SearchType } = require('@distube/ytdl-core');

const ytdl = new Ytdl();

// Embedのフィールド値は1024文字までなので、長いタイトルや作者名は省略する
const truncate = (text, max) =>
	text.length > max ? `${text.slice(0, max - 1)}…` : text;

// 秒数を m:ss または h:mm:ss に変換する
const formatDuration = (seconds) => {
	if (seconds === undefined) return '不明';
	const h = Math.floor(seconds / 3600);
	const m = Math.floor((seconds % 3600) / 60);
	const s = String(seconds % 60).padStart(2, '0');
	return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
};

module.exports = {
	data: new SlashCommandBuilder()
		.setName('yt_search')
		.setDescription('🔍YouTubeの動画を検索します')
		.addStringOption((option) =>
			option
				.setName('keyword')
				.setDescription('検索キーワード')
				.setRequired(true),
		),

	run: async (client, interaction) => {
		try {
			await interaction.deferReply();

			const keyword = interaction.options.getString('keyword');
			const options = { safeSearch: true, limit: 5 };

			const [playlists, videos] = await Promise.all([
				ytdl.search(keyword, { ...options, type: SearchType.Playlist }),
				ytdl.search(keyword, { ...options, type: SearchType.Video }),
			]);

			//プレイリストのデータ取得
			const playlistDescription = playlists.map(
				(playlist, i) =>
					`${i + 1}. **[\`${truncate(playlist.title, 60)}\`](${playlist.url})**(${
						playlist.videoCount ?? '?'
					}曲)｜作者： \`${truncate(playlist.author.name ?? '不明', 30)}\``,
			);

			//動画のデータ取得
			const videosDescription = videos.map(
				(video, i) =>
					`${i + 1}. **[\`${truncate(video.title, 60)}\`](${video.url})**｜\`[${
						video.isLive ? 'LIVE' : formatDuration(video.lengthSeconds)
					}]\`｜作者： \`${truncate(video.author.name ?? '不明', 30)}\``,
			);

			const embed = new EmbedBuilder()
				.setTitle(truncate(`ℹ️ 「${keyword}」の検索結果`, 256))
				.addFields({
					name: 'プレイリスト',
					value: playlistDescription.join('\n') || '見つかりませんでした。',
				})
				.addFields({
					name: '動画',
					value: videosDescription.join('\n') || '見つかりませんでした。',
				})
				.setColor(0xff0000);

			await interaction.editReply({ embeds: [embed] });
		} catch (err) {
			Sentry.captureException(err);
			await interaction
				.editReply({ content: '検索中にエラーが発生しました。' })
				.catch((replyError) => Sentry.captureException(replyError));
		}
	},
};
