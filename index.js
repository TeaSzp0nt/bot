
require('dotenv').config();

const {
    Client,
    GatewayIntentBits,
    Collection,
    REST,
    Routes
} = require('discord.js');

const fs = require('fs');
const path = require('path');

// Tworzenie klienta Discord
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers
    ]
});

const CEO_ROLE_ID = '1578545022792638731';
const ZARZAD_ROLE_ID = '1578545022792638730';

async function updateBotStatus() {
    try {
        const guild = await client.guilds.fetch(process.env.GUILD_ID);
        await guild.members.fetch({ force: true });

        const admins = guild.members.cache.filter(member =>
            member.permissions.has('Administrator') &&
            !member.roles.cache.has(CEO_ROLE_ID) &&
            !member.roles.cache.has(ZARZAD_ROLE_ID)
        );

        client.user.setActivity(
            `${admins.size} administratorów`,
            { type: 3 }
        );
    } catch (error) {
        console.error('Błąd aktualizacji statusu:', error);
    }
}

// Lista komend
client.commands = new Collection();

// Wczytywanie komend z folderu commands
const commandsPath = path.join(__dirname, 'commands');

if (!fs.existsSync(commandsPath)) {
    fs.mkdirSync(commandsPath);
}

const commandFiles = fs.readdirSync(commandsPath)
    .filter(file => file.endsWith('.js'));

const commandsToRegister = [];

for (const file of commandFiles) {
    const filePath = path.join(commandsPath, file);
    const command = require(filePath);

    if (command.event && command.execute) {
        client.on(command.event, async (...args) => {
            try {
                await command.execute(...args);
            } catch (error) {
                console.error(`Błąd zdarzenia ${command.event}:`, error);
            }
        });

        console.log(`Wczytano zdarzenie: ${command.event}`);
        continue;
    }

    if (!command.data || !command.execute) {
        console.log(`Pominięto ${file} - brak data lub execute.`);
        continue;
    }

    client.commands.set(command.data.name, command);
    commandsToRegister.push(command.data.toJSON());

    console.log(`Wczytano komendę: ${command.data.name}`);
}

// Rejestracja komend na serwerze
async function registerCommands() {
    const rest = new REST({ version: '10' })
        .setToken(process.env.DISCORD_TOKEN);

    await rest.put(
        Routes.applicationGuildCommands(
            process.env.CLIENT_ID,
            process.env.GUILD_ID
        ),
        { body: commandsToRegister }
    );

    console.log('Komendy zostały zarejestrowane!');
}

// Obsługa komend
client.on('interactionCreate', async interaction => {
    if (!interaction.isChatInputCommand()) return;

    const command = client.commands.get(interaction.commandName);

    if (!command) return;

    try {
        await command.execute(interaction, client);
    } catch (error) {
        console.error(error);

        const message = {
            content: 'Wystąpił błąd podczas wykonywania komendy.',
            ephemeral: true
        };

        if (interaction.replied || interaction.deferred) {
            await interaction.followUp(message);
        } else {
            await interaction.reply(message);
        }
    }
});

// Uruchamianie bota
client.once('ready', async () => {
    console.log(`Zalogowano jako ${client.user.tag}`);
    await updateBotStatus();
    setInterval(updateBotStatus, 5 * 60 * 1000);
});

async function startBot() {
    try {
        await registerCommands();
        await client.login(process.env.DISCORD_TOKEN);
    } catch (error) {
        console.error('Nie udało się uruchomić bota:', error);
    }
}
jak
startBot();
