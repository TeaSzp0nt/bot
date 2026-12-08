const {
    SlashCommandBuilder,
    EmbedBuilder,
    PermissionFlagsBits,
    MessageFlags
} = require('discord.js');

const OPIEKUN_ROLE_ID = '1578545022792638730';

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ogloszenie')
        .setDescription('Publikuje estetyczne ogłoszenie na kanale')
        .addStringOption(option =>
            option.setName('tresc')
                .setDescription('Treść ogłoszenia')
                .setRequired(true)
                .setMaxLength(4000)
        )
        .addStringOption(option =>
            option.setName('obraz')
                .setDescription('Opcjonalny link do obrazka')
                .setRequired(false)
                .setMaxLength(1000)
        ),

    async execute(interaction) {
        await interaction.deferReply({
            flags: MessageFlags.Ephemeral
        });

        try {
            const guild = interaction.guild;
            const executor = await guild.members.fetch(interaction.user.id);

            if (!executor.roles.cache.has(OPIEKUN_ROLE_ID)) {
                return interaction.editReply(
                    'Nie masz uprawnień! Komenda jest dostępna tylko dla opiekunów.'
                );
            }

            const channel = interaction.channel;

            if (
                !channel ||
                !channel.isTextBased() ||
                typeof channel.send !== 'function' ||
                typeof channel.permissionsFor !== 'function'
            ) {
                return interaction.editReply(
                    'Ogłoszenia można publikować tylko na kanale tekstowym.'
                );
            }

            const botMember = await guild.members.fetchMe();

            const channelPermissions = channel.permissionsFor(botMember);

            if (
                !channelPermissions ||
                !channelPermissions.has(PermissionFlagsBits.SendMessages) ||
                !channelPermissions.has(PermissionFlagsBits.EmbedLinks)
            ) {
                return interaction.editReply(
                    'Bot potrzebuje uprawnień do wysyłania wiadomości i osadzania linków na tym kanale.'
                );
            }

            const content = interaction.options.getString('tresc');
            const imageUrl = interaction.options.getString('obraz');

            const embed = new EmbedBuilder()
                .setColor(0x5865F2)
                .setDescription(`**${content}**`)
                .setFooter({
                    text: '📢 OGŁOSZENIE - ADMINISTRACJA'
                })
                .setTimestamp();

                
            if (imageUrl) {
                let parsedImageUrl;

                try {
                    parsedImageUrl = new URL(imageUrl);
                } catch {
                    return interaction.editReply(
                        'Podany link do obrazka jest nieprawidłowy.'
                    );
                }

                if (!['http:', 'https:'].includes(parsedImageUrl.protocol)) {
                    return interaction.editReply(
                        'Link do obrazka musi zaczynać się od http:// lub https://.'
                    );
                }

                embed.setImage(parsedImageUrl.toString());
            }

            await channel.send({ embeds: [embed] });

            return interaction.editReply(
                `✅ Ogłoszenie opublikowano na kanale ${channel}.`
            );
        } catch (error) {
            console.error('Błąd systemu ogłoszeń:', error);

            return interaction.editReply(
                'Nie udało się opublikować ogłoszenia. Sprawdź konsolę.'
            );
        }
    }
};