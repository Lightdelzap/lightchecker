const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason
} = require('@whiskeysockets/baileys');

const qrcode = require('qrcode-terminal');

async function startBot() {

    // auth session
    const { state, saveCreds } =
        await useMultiFileAuthState('./session');

    // socket
    const sock = makeWASocket({
        auth: state
    });

    // connection updates
    sock.ev.on('connection.update', (update) => {

        const {
            connection,
            lastDisconnect,
            qr
        } = update;

        // qr code
        if (qr) {

            qrcode.generate(qr, {
                small: true
            });
        }

        // connected
        if (connection === 'open') {

            console.log('✅ Bot connected');
        }

        // reconnect
        if (connection === 'close') {

            const shouldReconnect =
                lastDisconnect?.error?.output?.statusCode
                !== DisconnectReason.loggedOut;

            if (shouldReconnect) {

                console.log('🔄 Reconnecting...');
                startBot();
            }
        }
    });

    // save creds
    sock.ev.on('creds.update', saveCreds);

    // messages
    sock.ev.on('messages.upsert', async ({ messages }) => {

        try {

            const msg = messages[0];

            if (!msg.message) return;

            const from = msg.key.remoteJid;

            // text
            const text =
                msg.message?.conversation ||
                msg.message?.extendedTextMessage?.text ||
                '';

            console.log('MESSAGE:', text);

            // command
            if (text.startsWith('.check')) {

                // numbers
                const args =
    text.match(/\d+/g) || [];

                // no number
                if (args.length === 0) {

                    await sock.sendMessage(from, {
                        text:
`❌ Enter numbers

Example:
.check 919876543210 918888888888`
                    });

                    return;
                }

                // loading
                await sock.sendMessage(from, {
                    text: '⏳ Checking numbers...'
                });

                let replyText =
`📋 WhatsApp Number Checker

`;

                // loop
                for (const num of args) {

                    const number =
                        num.replace(/[^0-9]/g, '');

                    // skip empty
                    if (!number) continue;

                    try {

                        const result =
                            await sock.onWhatsApp(number);

                        // exists
                        if (result[0]?.exists) {

                            replyText +=
`✅ ${number}
`;

                        } else {

                            replyText +=
`❌ ${number}
`;
                        }

                    } catch (err) {

                        replyText +=
`⚠️ ${number} Error
`;
                    }
                }

                // final reply
                await sock.sendMessage(from, {
                    text: replyText
                });
            }

        } catch (err) {

            console.log('ERROR:', err);

        }

    });

}

startBot();