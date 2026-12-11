
require('dotenv').config();

const {
    Client,
    GatewayIntentBits,
    Collection,
    REST,
    Routes,
    ActivityType
} = require('discord.js');

const fs = require('fs');
const path = require('path');

// ID rang wykluczonych z liczenia
const CEO_ROLE_ID = '1578545022792638731';
const ZARZAD_ROLE_ID = '1578545022792638730';

// Tworzenie klienta Discord
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers
    ]
});

// Lista komend
client.commands = new Collection();

// Aktualizacja statusu administratorów
async function updateBotStatus() {
    try {
        const guild = await client.guilds.fetch(process.env.GUILD_ID);

        // Pobranie wszystkich członków serwera
        const members = await guild.members.fetch({ force: true });

        // Liczenie osób z uprawnieniem Administrator
        const admins = members.filter(member =>
            member.permissions.has('Administrator') &&
            !member.roles.cache.has(CEO_ROLE_ID) &&
            !member.roles.cache.has(ZARZAD_ROLE_ID)
        );

        const count = admins.size;
        const ending = count === 1
            ? 'administratora'
            : 'administratorów';

        client.user.setActivity(
            `${count} ${ending}`,
            { type: ActivityType.Watching }
        );

        console.log(`Status zaktualizowany: ${count} ${ending}`);

    } catch (error) {
        console.error('Błąd aktualizacji statusu:', error);
    }
}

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

// Uruchomienie bota
client.once('clientReady', async () => {
    console.log(`Zalogowano jako ${client.user.tag}`);

    await updateBotStatus();

    // Aktualizacja co 5 minut
    setInterval(updateBotStatus, 5 * 60 * 1000);
});

// Start
async function startBot() {
    try {
        await registerCommands();
        await client.login(process.env.DISCORD_TOKEN);
    } catch (error) {
        console.error('Nie udało się uruchomić bota:', error);
    }
}

startBot();
