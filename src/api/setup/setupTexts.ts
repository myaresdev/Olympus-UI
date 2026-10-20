/* The setup runs before any gamedata (UITexts included) can load, so its texts live here. */
const EN = {
    'setup.title': 'Set up your hotel',
    'setup.intro': 'The client needs three things before it can start. The values below were detected from the emulator: change them only if your hotel is reached from another address.',
    'setup.token.label': 'Setup token',
    'setup.token.hint': 'You are not on the same machine as the emulator: paste the token printed in the emulator log at start-up.',
    'setup.step.emulator': 'Emulator',
    'setup.step.assets': 'Assets',
    'setup.step.hotel': 'Hotel',
    'setup.step.summary': 'Summary',
    'setup.emulator.version': 'Emulator %version%, WebSocket on port %port%',
    'setup.emulator.socket.label': 'WebSocket URL (socket.url)',
    'setup.emulator.socket.hint': 'The address the browser uses to talk to the emulator. Behind a reverse proxy or Cloudflare use wss:// and your domain.',
    'setup.emulator.test': 'Test connection',
    'setup.emulator.testing': 'Connecting…',
    'setup.emulator.test.ok': 'The emulator answers on this address.',
    'setup.emulator.test.fail': 'No answer from this address. Check that the emulator is running, the port is open and the ws:// or wss:// scheme matches the page.',
    'setup.assets.label': 'Assets URL',
    'setup.assets.hint': 'Folder that contains bundled/, gamedata/, c_images/ and images/. The emulator serves its own copy from the path below.',
    'setup.assets.present': 'Assets found in %dir%',
    'setup.assets.missing': 'No assets in %dir%: copy the nitro-assets folder there or point to a server that already hosts them.',
    'setup.assets.test': 'Check assets',
    'setup.assets.testing': 'Checking…',
    'setup.assets.test.ok': 'FurnitureData.json found.',
    'setup.assets.test.fail': 'FurnitureData.json not found at this address (%status%).',
    'setup.hotel.name.label': 'Hotel name',
    'setup.hotel.name.hint': 'Replaces "Habbo" in the client texts. Leave empty to keep the default.',
    'setup.summary.intro': 'The two configuration files will be written here:',
    'setup.summary.unchanged': 'as detected',
    'setup.summary.readonly': 'The emulator cannot write into its ui/configuration folder. Download the two files and copy them there yourself.',
    'setup.summary.download': 'Download the two files',
    'setup.save': 'Save and start',
    'setup.saving': 'Saving…',
    'setup.back': 'Back',
    'setup.next': 'Next',
    'setup.error.load': 'The setup API did not answer (%error%). Is the client served by the emulator plugin?',
    'setup.error.token': 'Token refused.',
    'setup.error.save': 'Save failed (%error%).'
} as const;

export type SetupTextKey = keyof typeof EN;

const IT: Record<SetupTextKey, string> = {
    'setup.title': 'Configura il tuo hotel',
    'setup.intro': "Al client servono tre cose per partire. I valori qui sotto sono stati rilevati dall'emulatore: cambiali solo se il tuo hotel si raggiunge da un altro indirizzo.",
    'setup.token.label': 'Token di setup',
    'setup.token.hint': "Non sei sulla stessa macchina dell'emulatore: incolla il token stampato nel log dell'emulatore all'avvio.",
    'setup.step.emulator': 'Emulatore',
    'setup.step.assets': 'Asset',
    'setup.step.hotel': 'Hotel',
    'setup.step.summary': 'Riepilogo',
    'setup.emulator.version': 'Emulatore %version%, WebSocket sulla porta %port%',
    'setup.emulator.socket.label': 'URL WebSocket (socket.url)',
    'setup.emulator.socket.hint': "L'indirizzo che il browser usa per parlare con l'emulatore. Dietro un reverse proxy o Cloudflare usa wss:// e il tuo dominio.",
    'setup.emulator.test': 'Prova la connessione',
    'setup.emulator.testing': 'Connessione…',
    'setup.emulator.test.ok': "L'emulatore risponde a questo indirizzo.",
    'setup.emulator.test.fail': "Nessuna risposta da questo indirizzo. Controlla che l'emulatore sia acceso, che la porta sia aperta e che lo schema ws:// o wss:// corrisponda alla pagina.",
    'setup.assets.label': 'URL degli asset',
    'setup.assets.hint': "Cartella che contiene bundled/, gamedata/, c_images/ e images/. L'emulatore serve la propria copia dal percorso qui sotto.",
    'setup.assets.present': 'Asset trovati in %dir%',
    'setup.assets.missing': 'Nessun asset in %dir%: copia lì la cartella nitro-assets oppure indica un server che li ospita già.',
    'setup.assets.test': 'Verifica gli asset',
    'setup.assets.testing': 'Verifica…',
    'setup.assets.test.ok': 'FurnitureData.json trovato.',
    'setup.assets.test.fail': 'FurnitureData.json non trovato a questo indirizzo (%status%).',
    'setup.hotel.name.label': "Nome dell'hotel",
    'setup.hotel.name.hint': 'Sostituisce "Habbo" nei testi del client. Lascia vuoto per tenere il nome predefinito.',
    'setup.summary.intro': 'I due file di configurazione verranno scritti qui:',
    'setup.summary.unchanged': 'come rilevato',
    'setup.summary.readonly': "L'emulatore non può scrivere nella sua cartella ui/configuration. Scarica i due file e copiali lì a mano.",
    'setup.summary.download': 'Scarica i due file',
    'setup.save': 'Salva e avvia',
    'setup.saving': 'Salvataggio…',
    'setup.back': 'Indietro',
    'setup.next': 'Avanti',
    'setup.error.load': "L'API di setup non risponde (%error%). Il client è servito dal plugin dell'emulatore?",
    'setup.error.token': 'Token rifiutato.',
    'setup.error.save': 'Salvataggio fallito (%error%).'
};

export const setupLocale = (language: string = typeof navigator === 'undefined' ? 'en' : navigator.language): 'it' | 'en' =>
    (language || '').toLowerCase().startsWith('it') ? 'it' : 'en';

export const setupText = (key: SetupTextKey, params: Record<string, string | number> = {}, locale = setupLocale()): string => {
    const table = locale === 'it' ? IT : EN;
    let text: string = table[key] ?? EN[key];

    for (const [name, value] of Object.entries(params)) text = text.replace(`%${name}%`, String(value));

    return text;
};
