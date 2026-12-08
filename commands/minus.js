
const {
    SlashCommandBuilder,
    EmbedBuilder,
    PermissionFlagsBits,
    MessageFlags
} = require('discord.js');

const ZARZAD_ROLE_ID = '1578545022792638730';
const LOG_CHANNEL_ID = '1578545025942429719';

const MINUS_ROLES = [
    '1578545022369009793',
    '1578545022369009792',
    '1579767259650326538'
];

module.exports = {
    data: new SlashCommandBuilder()
        .setName('nadaj-minus1')
        .setDescription('Nadaje kolejnego minusa graczowi')
        .addUserOption(option =>
            option.setName('gracz')
                .setDescription('Wybierz gracza')
                .setRequired(true)
        )
        .addStringOption(option =>
            option.setName('powod')
                .setDescription('Powód nadania minusa')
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
                    'Nie możesz nadać minusa samemu sobie!'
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

            const minusRoles = [];

            for (const roleId of MINUS_ROLES) {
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

                minusRoles.push(role);
            }

            const currentLevel = minusRoles.reduce(
                (level, role, index) =>
                    target.roles.cache.has(role.id)
                        ? Math.max(level, index + 1)
                        : level,
                0
            );

            if (currentLevel >= 3) {
                return interaction.editReply(
                    'Ten gracz ma już maksymalny poziom minusów: 3/3!'
                );
            }

            const nextLevel = currentLevel + 1;
            const nextRole = minusRoles[nextLevel - 1];

            // Dodajemy nową rangę, nie usuwając poprzednich.
            await target.roles.add(nextRole, reason);

            const centeredReason = `${'\u2003'.repeat(14)}⚖️ **Powód kary:** ${reason}`;
            const reasonFieldValue = centeredReason.length <= 1024
                ? centeredReason
                : `⚖️ **Powód kary:** ${reason}`;

            const embed = new EmbedBuilder()
                .setColor(0xB22222)
                .setDescription('# MINUS X 1')
                .setThumbnail(target.displayAvatarURL({ size: 128 }))
                .addFields(
                    {
                        name: '👤 Osoba ukarana:',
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
                        name: '🔢 Ilość minusów:',
                        value: '1',
                        inline: true
                    },
                    {
                        name: '📊 Stan minusów:',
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
                    'Minus został nadany, ale nie znaleziono kanału logów.'
                );
            }

            await logChannel.send({ embeds: [embed] });

            return interaction.editReply(
                `Pomyślnie nadano **MINUS ${nextLevel}** użytkownikowi ${user.tag}!`
            );

        } catch (error) {
            console.error('Błąd systemu minusów:', error);

            return interaction.editReply(
                'Wystąpił błąd podczas nadawania minusa. Sprawdź konsolę.'
            );
        }
    }
};
