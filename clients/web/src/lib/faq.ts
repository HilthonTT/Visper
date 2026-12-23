/** FAQ entries, mirroring the CLI's `embeds/faq.json`. */
export const faq: { question: string; answer: string }[] = [
	{
		question: "Do I need to create an account to use this chat app?",
		answer:
			"No account needed. Just launch the app and start chatting immediately.",
	},
	{
		question: "How do I start a new chat room?",
		answer:
			"Simply create a room from the main menu. Press ctrl+p in the room for its invite code (and a QR code) to share with others.",
	},
	{
		question: "How do people join my room?",
		answer:
			"Share the invite code with anyone you want to chat with. They paste it on the Join page and they're in. The invite code carries the room's encryption key, which the server never sees, so share it only with people you invite.",
	},
	{
		question: "What information do I need to provide?",
		answer: "None. No email, phone number, or personal details required.",
	},
	{
		question: "How do I delete a room?",
		answer:
			'The room creator can delete it at any time: with "delete" here, or by leaving it (ctrl+b) in the terminal app. Once deleted, all messages are removed.',
	},
	{
		question: "What happens to my messages when I close the app?",
		answer:
			"Messages only exist while the room is active. Once the room is deleted, all chat history is permanently removed.",
	},
	{
		question: "Can I use this on multiple devices?",
		answer:
			"Yes, just paste the same invite code on any device running the terminal app.",
	},
	{
		question: "Is my chat private?",
		answer:
			"Chats are private to room members. Since no personal data is collected, your identity remains anonymous.",
	},
	{
		question: "How many people can join a room?",
		answer:
			"This depends on your server configuration, but rooms support multiple participants simultaneously.",
	},
	{
		question: "Do I need an internet connection?",
		answer:
			"Yes, an active internet connection is required to create, join, and participate in chat rooms.",
	},
];
