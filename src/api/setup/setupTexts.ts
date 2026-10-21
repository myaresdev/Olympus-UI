/* The setup runs before any gamedata (UITexts included) can load, so its texts live here. */
const EN = {
    'setup.title': 'Set up your hotel',
    'setup.intro':
        'The client needs three things before it can start. The values below were detected from the emulator: change them only if your hotel is reached from another address.',
    'setup.auth.title': 'Who is setting this up?',
    'setup.auth.confirm': 'Confirm the password of %username% (rank %rank%) to unlock the setup.',
    'setup.auth.password': 'Password',
    'setup.auth.submit': 'Unlock',
    'setup.auth.checking': 'Checking…',
    'setup.auth.no.account': 'Open the client from your CMS while logged in with an account of rank %rank% or higher: the setup page will recognise you.',
    'setup.auth.rank.low': '%username% has rank %rank%: the setup needs rank %min% or higher.',
    'setup.auth.failed.invalid_password': 'Wrong password.',
    'setup.auth.failed.too_many_attempts': 'Too many attempts, wait two minutes.',
    'setup.auth.failed.unknown_ticket': 'This login ticket is no longer valid: go back to the CMS and open the client again.',
    'setup.auth.failed.password_hash_unsupported':
        'The CMS stores passwords in a format the plugin cannot verify (not bcrypt). Use the setup token from the emulator log instead.',
    'setup.auth.failed.generic': 'Could not verify the password (%error%).',
    'setup.token.toggle': 'Use the setup token from the emulator log instead',
    'setup.token.label': 'Setup token',
    'setup.token.hint': 'Printed in the emulator console at start-up, next to the setup URL.',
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
    'setup.emulator.test.fail':
        'No answer from this address. Check that the emulator is running, the port is open and the ws:// or wss:// scheme matches the page.',
    'setup.assets.label': 'Assets URL',
    'setup.assets.hint': 'Public folder of your website that contains bundled/, gamedata/, c_images/ and images/.',
    'setup.assets.present': 'The emulator also hosts the assets from %dir%',
    'setup.assets.missing': 'olympus.ui.assets.dir points to %dir% but bundled/ and gamedata/ are not there: fix the folder or use the URL of your website.',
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
    'setup.intro':
        "Al client servono tre cose per partire. I valori qui sotto sono stati rilevati dall'emulatore: cambiali solo se il tuo hotel si raggiunge da un altro indirizzo.",
    'setup.auth.title': 'Chi sta configurando?',
    'setup.auth.confirm': 'Conferma la password di %username% (rank %rank%) per sbloccare il setup.',
    'setup.auth.password': 'Password',
    'setup.auth.submit': 'Sblocca',
    'setup.auth.checking': 'Verifica…',
    'setup.auth.no.account': 'Apri il client dal tuo CMS mentre sei loggato con un account di rank %rank% o superiore: la pagina di setup ti riconoscerà.',
    'setup.auth.rank.low': '%username% ha rank %rank%: il setup richiede rank %min% o superiore.',
    'setup.auth.failed.invalid_password': 'Password errata.',
    'setup.auth.failed.too_many_attempts': 'Troppi tentativi, aspetta due minuti.',
    'setup.auth.failed.unknown_ticket': 'Questo ticket di accesso non è più valido: torna sul CMS e riapri il client.',
    'setup.auth.failed.password_hash_unsupported':
        "Il CMS salva le password in un formato che il plugin non può verificare (non bcrypt). Usa il token di setup del log dell'emulatore.",
    'setup.auth.failed.generic': 'Impossibile verificare la password (%error%).',
    'setup.token.toggle': "Usa invece il token di setup del log dell'emulatore",
    'setup.token.label': 'Token di setup',
    'setup.token.hint': "Stampato nella console dell'emulatore all'avvio, accanto all'URL del setup.",
    'setup.step.emulator': 'Emulatore',
    'setup.step.assets': 'Asset',
    'setup.step.hotel': 'Hotel',
    'setup.step.summary': 'Riepilogo',
    'setup.emulator.version': 'Emulatore %version%, WebSocket sulla porta %port%',
    'setup.emulator.socket.label': 'URL WebSocket (socket.url)',
    'setup.emulator.socket.hint':
        "L'indirizzo che il browser usa per parlare con l'emulatore. Dietro un reverse proxy o Cloudflare usa wss:// e il tuo dominio.",
    'setup.emulator.test': 'Prova la connessione',
    'setup.emulator.testing': 'Connessione…',
    'setup.emulator.test.ok': "L'emulatore risponde a questo indirizzo.",
    'setup.emulator.test.fail':
        "Nessuna risposta da questo indirizzo. Controlla che l'emulatore sia acceso, che la porta sia aperta e che lo schema ws:// o wss:// corrisponda alla pagina.",
    'setup.assets.label': 'URL degli asset',
    'setup.assets.hint': 'Cartella pubblica del tuo sito che contiene bundled/, gamedata/, c_images/ e images/.',
    'setup.assets.present': "L'emulatore ospita anche gli asset da %dir%",
    'setup.assets.missing': "olympus.ui.assets.dir punta a %dir% ma bundled/ e gamedata/ non ci sono: correggi la cartella oppure usa l'URL del tuo sito.",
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
