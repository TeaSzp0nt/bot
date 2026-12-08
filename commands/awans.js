
const {
    SlashCommandBuilder,
    EmbedBuilder,
    PermissionFlagsBits,
    MessageFlags
} = require('discord.js');

const OPIEKUN_ROLE_ID = '1578545022792638730';
const LOG_CHANNEL_ID = '1578545025942429719';

module.exports = {
    data: new SlashCommandBuilder()
        .setName('awans')
        .setDescription('Awansuje gracza na wyższą rangę')
        .addUserOption(option =>
            option.setName('gracz')
                .setDescription('Wybierz gracza')
                .setRequired(true)
        )
        .addRoleOption(option =>
            option.setName('stara_ranga')
                .setDescription('Wybierz obecną rangę do zmiany')
                .setRequired(true)
        )
        .addRoleOption(option =>
            option.setName('nowa_ranga')
                .setDescription('Wybierz nową, wyższą rangę')
                .setRequired(true)
        )
        .addStringOption(option =>
            option.setName('powod')
                .setDescription('Podaj powód awansu')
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

            if (!executor.roles.cache.has(OPIEKUN_ROLE_ID)) {
                return interaction.editReply(
                    'Nie masz uprawnień! Komenda jest dostępna tylko dla opiekunów.'
                );
            }

            if (!botMember.permissions.has(PermissionFlagsBits.ManageRoles)) {
                return interaction.editReply(
                    'Bot nie ma uprawnienia Zarządzanie rolami!'
                );
            }

            const user = interaction.options.getUser('gracz');
            const oldRole = interaction.options.getRole('stara_ranga');
            const newRole = interaction.options.getRole('nowa_ranga');
            const reason = interaction.options.getString('powod');

            if (oldRole.id === newRole.id) {
                return interaction.editReply(
                    'Obecna i nowa ranga nie mogą być takie same!'
                );
            }

            if (newRole.position <= oldRole.position) {
                return interaction.editReply(
                    'Nowa ranga musi być wyższa od obecnej!'
                );
            }

            const target = await guild.members.fetch(user.id);

            if (!target.manageable) {
                return interaction.editReply(
                    'Bot nie może zarządzać rangami tego użytkownika. Sprawdź hierarchię ról.'
                );
            }

            if (!target.roles.cache.has(oldRole.id)) {
                return interaction.editReply(
                    'Ten gracz nie posiada wybranej obecnej rangi!'
                );
            }

            for (const role of [oldRole, newRole]) {
                if (
                    role.managed ||
                    role.position >= botMember.roles.highest.position
                ) {
                    return interaction.editReply(
                        `Bot nie może zarządzać rangą ${role.name}. Sprawdź hierarchię ról.`
                    );
                }
            }

            if (target.roles.cache.has(newRole.id)) {
                return interaction.editReply(
                    'Ten gracz już posiada wybraną nową rangę!'
                );
            }

            await target.roles.add(
                newRole,
                `Awans wykonany przez ${interaction.user.tag}`
            );

            await target.roles.remove(
                oldRole,
                `Awans wykonany przez ${interaction.user.tag}`
            );

            const embed = new EmbedBuilder()
                .setColor(0x2ECC71)
                .setDescription('# AWANS')
                .setThumbnail(target.displayAvatarURL({ size: 128 }))
                .addFields(
                    {
                        name: '👤 Osoba awansowana:',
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
                        name: '🔻 Ranga przed awansem:',
                        value: `${oldRole}`,
                        inline: true
                    },
                    {
                        name: '🔺 Ranga po awansie:',
                        value: `${newRole}`,
                        inline: true
                    },
                    {
                        name: '\u200B',
                        value: `🌟 **Powód awansu:** ${reason}`,
                        inline: false
                    }
                );

            const logChannel = await guild.channels.fetch(LOG_CHANNEL_ID);

            if (!logChannel || !logChannel.isTextBased()) {
                return interaction.editReply(
                    'Awans wykonany, ale nie znaleziono kanału logów.'
                );
            }

            await logChannel.send({ embeds: [embed] });

            return interaction.editReply(
                `Pomyślnie awansowano ${user.tag}!\nRanga przed awansem: **${oldRole.name}**\nRanga po awansie: **${newRole.name}**`
            );

        } catch (error) {
            console.error('Błąd systemu awansów:', error);

            return interaction.editReply(
                'Wystąpił błąd podczas awansu. Sprawdź konsolę.'
            );
        }
    }
};
