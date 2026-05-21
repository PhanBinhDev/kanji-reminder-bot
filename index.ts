import { 
  Client, 
  GatewayIntentBits, 
  ActionRowBuilder, 
  ButtonBuilder, 
  ButtonStyle, 
  TextChannel, 
  ComponentType,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle
} from 'discord.js';
import * as dotenv from 'dotenv';

dotenv.config();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

// Hàm tạo tin nhắn nhắc nhở kèm nút bấm
async function sendDailyReminder(channelId: string) {
  const channel = await client.channels.fetch(channelId) as TextChannel;
  if (!channel) return;

  // Tạo 2 nút bấm: Đã học và Bận
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId('learned_btn')
      .setLabel('Đã học xong! ✅')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId('skip_btn')
      .setLabel('Hôm nay bận mất rồi ❌')
      .setStyle(ButtonStyle.Danger)
  );

  const message = await channel.send({
    content: `🔔 **Ding dong! Đến giờ học Kanji rồi.**\nHôm nay bạn đã hoàn thành bài học chưa? Hãy bấm xác nhận bên dưới nhé!`,
    components: [row]
  });

  // Tạo bộ lắng nghe sự kiện bấm nút (Collector) có hiệu lực trong 24 giờ
  const collector = message.createMessageComponentCollector({
    componentType: ComponentType.Button,
    time: 24 * 60 * 60 * 1000 
  });

  collector.on('collect', async (interaction) => {
    // Vô hiệu hóa các nút sau khi người dùng tương tác
    const disabledRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId('learned_btn').setLabel('Đã học xong! ✅').setStyle(ButtonStyle.Success).setDisabled(true),
      new ButtonBuilder().setCustomId('skip_btn').setLabel('Hôm nay bận mất rồi ❌').setStyle(ButtonStyle.Danger).setDisabled(true)
    );

    if (interaction.customId === 'learned_btn') {
      // Tạo modal thu thập thông tin
      const modal = new ModalBuilder()
        .setCustomId('learned_modal')
        .setTitle('Cập nhật tiến độ Kanji');

      // Tạo các trường nhập liệu
      const sectionInput = new TextInputBuilder()
        .setCustomId('section_input')
        .setLabel('Chapter / Section')
        .setStyle(TextInputStyle.Short)
        .setPlaceholder('Ví dụ: Chapter 3 hoặc Section 2')
        .setRequired(true);

      const unitInput = new TextInputBuilder()
        .setCustomId('unit_input')
        .setLabel('Unit')
        .setStyle(TextInputStyle.Short)
        .setPlaceholder('Ví dụ: Unit 4 hoặc Unit 5')
        .setRequired(true);

      // Thêm các trường vào modal (mỗi trường cần nằm trong 1 ActionRow riêng biệt)
      const firstRow = new ActionRowBuilder<TextInputBuilder>().addComponents(sectionInput);
      const secondRow = new ActionRowBuilder<TextInputBuilder>().addComponents(unitInput);

      modal.addComponents(firstRow, secondRow);

      // Hiển thị modal cho người dùng
      await interaction.showModal(modal);

      // Chờ người dùng submit modal
      try {
        const modalInteraction = await interaction.awaitModalSubmit({
          filter: (i) => i.customId === 'learned_modal' && i.user.id === interaction.user.id,
          time: 10 * 60 * 1000 // Chờ tối đa 10 phút
        });

        const section = modalInteraction.fields.getTextInputValue('section_input');
        const unit = modalInteraction.fields.getTextInputValue('unit_input');
        const today = new Date().toLocaleDateString('vi-VN');

        if (modalInteraction.isFromMessage()) {
          await modalInteraction.update({
            content: `🔥 **Tuyệt vời!** Bạn đã xác nhận học Kanji ngày hôm nay (${today}) tại **${section} - ${unit}**. Tiếp tục phát huy nhé! 🎉`,
            components: [] // Ẩn hoàn toàn nút sau khi xác nhận
          });
        }
      } catch (err) {
        console.log('Không nhận được submit modal hoặc có lỗi xảy ra:', err);
      }
    } else if (interaction.customId === 'skip_btn') {
      await interaction.update({
        content: `🥺 Tiếc quá! Mai phải cày bù gấp đôi đấy nhé ông ơi... 📚`,
        components: [] // Ẩn hoàn toàn nút sau khi bấm skip
      });
    }
  });

  collector.on('end', async (_, reason) => {
    if (reason === 'time') {
      // Nếu quá 24h không ai bấm thì ẩn nút đi
      await message.edit({ components: [] }).catch(() => {});
    }
  });
}

client.once('ready', () => {
  console.log(`🤖 Bot ${client.user?.tag} đã sẵn sàng hoạt động!`);

  const channelId = process.env.CHANNEL_ID!;

  // 1. CHẠY TEST: Gửi thử 1 tin nhắn sau khi bot online 5 giây để bạn check giao diện
  setTimeout(() => {
    console.log('Sending test reminder...');
    sendDailyReminder(channelId);
  }, 5000);

  // 2. LẬP LỊCH HÀNG NGÀY: Kiểm tra mỗi phút để gửi đúng giờ cố định
  // Ví dụ: Muốn gửi vào lúc 21:00 (9h tối) mỗi ngày
  setInterval(() => {
    const now = new Date();
    if (now.getHours() === 21 && now.getMinutes() === 0) {
      sendDailyReminder(channelId);
    }
  }, 60 * 1000); // Check mỗi 60 giây
});

client.login(process.env.DISCORD_TOKEN);
