
const {
    SlashCommandBuilder,
    EmbedBuilder,
    PermissionFlagsBits,
    MessageFlags
} = require('discord.js');

const ZARZAD_ROLE_ID = '1578545022792638730';
const LOG_CHANNEL_ID = '1578545025942429719';

const PLUS_ROLES = [
    '1578545022402437231',
    '1578545022369009791',
    '1579800061003698207'
];

module.exports = {
    data: new SlashCommandBuilder()
        .setName('nadaj-plus1')
        .setDescription('Nadaje kolejnego plusa graczowi')
        .addUserOption(option =>
            option.setName('gracz')
                .setDescription('Wybierz gracza')
                .setRequired(true)
        )
        .addStringOption(option =>
            option.setName('powod')
                .setDescription('Powód nadania plusa')
                .setRequired(true)
                .setMaxLength(1000)
        ),

    async execute(interaction) {
        await interaction.deferReply({
            flags: MessageFlags.Ephemeral
        });

        try {
            const guild = interaction.guild;
            const executor = await guild.members.fetch(interaction.user.id);
            const botMember = await guild.members.fetchMe();

            if (!executor.roles.cache.has(ZARZAD_ROLE_ID)) {
                return interaction.editReply(
                    'Nie masz uprawnień! Komenda jest dostępna tylko dla zarządu.'
                );
            }

            const user = interaction.options.getUser('gracz');
            const reason = interaction.options.getString('powod');

            if (user.id === executor.id) {
                return interaction.editReply(
                    'Nie możesz nadać plusa samemu sobie!'
                );
            }

            const target = await guild.members.fetch(user.id);

            if (!botMember.permissions.has(PermissionFlagsBits.ManageRoles)) {
                return interaction.editReply(
                    'Bot nie ma uprawnienia Zarządzanie rolami!'
                );
            }

            if (!target.manageable) {
                return interaction.editReply(
                    'Bot nie może zarządzać rangami tego użytkownika. Sprawdź hierarchię ról.'
                );
            }

            const plusRoles = [];

            for (const roleId of PLUS_ROLES) {
                const role = await guild.roles.fetch(roleId);

                if (!role) {
                    return interaction.editReply(
                        `Nie znaleziono rangi o ID: ${roleId}`
                    );
                }

                if (
                    role.managed ||
                    role.position >= botMember.roles.highest.position
                ) {
                    return interaction.editReply(
                        `Bot nie może zarządzać rangą ${role.name}. Sprawdź hierarchię ról.`
                    );
                }

                plusRoles.push(role);
            }

            const currentLevel = plusRoles.reduce(
                (level, role, index) =>
                    target.roles.cache.has(role.id)
                        ? Math.max(level, index + 1)
                        : level,
                0
            );

            if (currentLevel >= 3) {
                return interaction.editReply(
                    'Ten gracz ma już maksymalny poziom plusów: 3/3!'
                );
            }

            const nextLevel = currentLevel + 1;
            const nextRole = plusRoles[nextLevel - 1];

            // Dodajemy nową rangę, nie usuwając poprzednich.
            await target.roles.add(nextRole, reason);

            const centeredReason = `${'\u2003'.repeat(14)}🎉 **Powód przyznania plusa:** ${reason}`;
            const reasonFieldValue = centeredReason.length <= 1024
                ? centeredReason
                : `🎉 **Powód przyznania plusa:** ${reason}`;

            const embed = new EmbedBuilder()
                .setColor(0x2ECC71)
                .setDescription('# PLUS X 1')
                .setThumbnail(target.displayAvatarURL({ size: 128 }))
                .addFields(
                    {
                        name: '👤 Osoba otrzymująca plus:',
                        value: `<@${target.id}>`,
                        inline: true
                    },
                    {
                        name: '✅ Zatwierdził:',
                        value: `<@${executor.id}>`,
                        inline: true
                    },
                    {
                        name: '\u200B',
                        value: '\u200B',
                        inline: false
                    },
                    {
                        name: '🔢 Ilość plusów:',
                        value: '1',
                        inline: true
                    },
                    {
                        name: '📊 Stan plusów:',
                        value: `${nextLevel}/3`,
                        inline: true
                    },
                    {
                        name: '\u200B',
                        value: reasonFieldValue,
                        inline: false
                    }
                );

            const logChannel = await guild.channels.fetch(LOG_CHANNEL_ID);

            if (!logChannel || !logChannel.isTextBased()) {
                return interaction.editReply(
                    'Plus został nadany, ale nie znaleziono kanału logów.'
                );
            }

            await logChannel.send({ embeds: [embed] });

            return interaction.editReply(
                `Pomyślnie nadano **PLUS ${nextLevel}** użytkownikowi ${user.tag}!`
            );

        } catch (error) {
            console.error('Błąd systemu plusów:', error);

            return interaction.editReply(
                'Wystąpił błąd podczas nadawania plusa. Sprawdź konsolę.'
            );
        }
    }
};
