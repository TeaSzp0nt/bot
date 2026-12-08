const {
    SlashCommandBuilder,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelType,
    PermissionFlagsBits,
    MessageFlags
} = require('discord.js');

const MAX_MESSAGES_PER_COMMAND = 1000;
const BULK_DELETE_LIMIT = 100;
const BULK_DELETE_MAX_AGE = 14 * 24 * 60 * 60 * 1000;
const ZARZAD_ROLE_ID = '1578545022792638730';

module.exports = {
    data: new SlashCommandBuilder()
        .setName('clearchat')
        .setDescription('Czyści wskazaną liczbę ostatnich wiadomości')
        .addIntegerOption(option =>
            option.setName('liczba')
                .setDescription('Liczba wiadomości do usunięcia (1–1000)')
                .setRequired(true)
                .setMinValue(1)
                .setMaxValue(MAX_MESSAGES_PER_COMMAND)
        ),

    async execute(interaction) {
        let deletedCount = 0;

        await interaction.deferReply({
            flags: MessageFlags.Ephemeral
        });

        try {
            const channel = interaction.channel;
            const supportedChannelTypes = [
                ChannelType.GuildText,
                ChannelType.GuildAnnouncement
            ];

            if (!channel || !supportedChannelTypes.includes(channel.type)) {
                return interaction.editReply(
                    'Tej komendy można użyć tylko na kanale tekstowym.'
                );
            }

            const member = await interaction.guild.members.fetch(interaction.user.id);
            const botMember = await interaction.guild.members.fetchMe();
            const botPermissions = channel.permissionsFor(botMember);

            if (!member.roles.cache.has(ZARZAD_ROLE_ID)) {
                return interaction.editReply(
                    'Nie masz uprawnień! Komenda jest dostępna tylko dla zarządu.'
                );
            }

            if (
                !botPermissions ||
                !botPermissions.has(PermissionFlagsBits.ManageMessages) ||
                !botPermissions.has(PermissionFlagsBits.ReadMessageHistory) ||
                !botPermissions.has(PermissionFlagsBits.EmbedLinks)
            ) {
                return interaction.editReply(
                    'Bot potrzebuje uprawnień Zarządzanie wiadomościami, Czytanie historii wiadomości i Osadzanie linków.'
                );
            }

            const amount = interaction.options.getInteger('liczba');
            const confirmId = `clearchat-confirm-${interaction.id}`;
            const cancelId = `clearchat-cancel-${interaction.id}`;

            const confirmationEmbed = new EmbedBuilder()
                .setColor(0xED4245)
                .setTitle('🧹 Potwierdź czyszczenie czatu')
                .setDescription(
                    `Z kanału ${channel} zostanie usuniętych maksymalnie **${amount}** wiadomości.\n\n` +
                    'Przypięte wiadomości oraz wiadomości starsze niż 14 dni zostaną zachowane.'
                );

            const buttons = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(confirmId)
                    .setLabel('Wyczyść czat')
                    .setEmoji('🗑️')
                    .setStyle(ButtonStyle.Danger),
                new ButtonBuilder()
                    .setCustomId(cancelId)
                    .setLabel('Anuluj')
                    .setStyle(ButtonStyle.Secondary)
            );

            await interaction.editReply({
                embeds: [confirmationEmbed],
                components: [buttons]
            });

            const confirmationMessage = await interaction.fetchReply();
            const confirmation = await confirmationMessage.awaitMessageComponent({
                filter: component =>
                    component.user.id === interaction.user.id &&
                    [confirmId, cancelId].includes(component.customId),
                time: 30_000
            }).catch(error => {
                if (error.code === 'InteractionCollectorError') {
                    return null;
                }

                throw error;
            });

            if (!confirmation) {
                return interaction.editReply({
                    content: '⌛ Potwierdzenie wygasło. Nie usunięto żadnych wiadomości.',
                    embeds: [],
                    components: []
                });
            }

            if (confirmation.customId === cancelId) {
                return confirmation.update({
                    content: 'Anulowano. Nie usunięto żadnych wiadomości.',
                    embeds: [],
                    components: []
                });
            }

            await confirmation.update({
                content: '⏳ Czyszczę czat…',
                embeds: [],
                components: []
            });

            let before;
            let reachedAgeLimit = false;
            const cutoff = Date.now() - BULK_DELETE_MAX_AGE;

            while (deletedCount < amount && !reachedAgeLimit) {
                const batchLimit = Math.min(
                    BULK_DELETE_LIMIT,
                    amount - deletedCount
                );
                const fetchOptions = { limit: batchLimit };

                if (before) {
                    fetchOptions.before = before;
                }

                const messages = await channel.messages.fetch(fetchOptions);

                if (messages.size === 0) {
                    break;
                }

                before = messages.last().id;
                reachedAgeLimit = messages.some(
                    message => message.createdTimestamp < cutoff
                );

                const deletableMessages = messages.filter(
                    message =>
                        !message.pinned &&
                        message.createdTimestamp >= cutoff
                );

                if (deletableMessages.size === 1) {
                    await deletableMessages.first().delete();
                    deletedCount += 1;
                } else if (deletableMessages.size > 1) {
                    const deletedMessages = await channel.bulkDelete(
                        deletableMessages,
                        true
                    );
                    deletedCount += deletedMessages.size;
                }

                if (messages.size < batchLimit) {
                    break;
                }
            }

            const resultMessage = deletedCount === amount
                ? `✅ Usunięto **${deletedCount}** wiadomości z ${channel}.`
                : `✅ Usunięto **${deletedCount}** z ${amount} wiadomości z ${channel}. Pozostałe były przypięte, starsze niż 14 dni albo nie było ich wystarczająco dużo.`;

            return interaction.editReply({
                content: resultMessage,
                embeds: [],
                components: []
            });
        } catch (error) {
            console.error('Błąd podczas czyszczenia czatu:', error);

            return interaction.editReply({
                content: `Nie udało się dokończyć czyszczenia. Usunięto wcześniej: ${deletedCount} wiadomości.`,
                embeds: [],
                components: []
            });
        }
    }
};