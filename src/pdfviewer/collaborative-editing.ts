import { loadCultureFiles } from '../common/culture-loader';
import { PdfViewer, Toolbar, Magnification, Navigation, LinkAnnotation, BookmarkView,
	ThumbnailView, Print, TextSelection, TextSearch, Annotation, FormFields, FormDesigner, PageOrganizer,
	CollaborativeEditingHandler, PageOrganizerSettingsModel } from '@syncfusion/ej2-pdfviewer';
import { CollaborationClient, ICollaborationProvider, ICollaborationActionData } from '@syncfusion/ej2-collaborator';

interface CollaborativeEditingData {
	serviceUrl: string;
	userList: string[];
	userImages: { [key: string]: string };
}

const collaborativeEditingData: CollaborativeEditingData = {
	serviceUrl: 'https://newapp-278444-d4gpg4hsgeg3gzas.centralindia-01.azurewebsites.net/',
	userList: ['Bryan', 'Louis', 'Grace', 'Alvin'],
	userImages: {
		Bryan: 'https://ej2.syncfusion.com/demos/src/avatar/images/pic01.png',
		Grace: 'https://ej2.syncfusion.com/demos/src/avatar/images/pic03.png',
		Louis: 'https://ej2.syncfusion.com/demos/src/avatar/images/pic02.png',
		Alvin: 'https://ej2.syncfusion.com/demos/src/avatar/images/pic04.png'
	}
};

class PdfViewerAdapter implements ICollaborationProvider {
	private static readonly activeRoomIdsStorageKey: string = 'PdfViewerAdapter.activeRoomIds';
	private collaborativeEditingHandler: CollaborativeEditingHandler;
	private currentUser: string;
	private userImages: { [key: string]: string };
	private pendingOperations: any[] = [];

	public currentRoomName: string = '';

	constructor(
		private viewer: PdfViewer,
		private serviceUrl: string,
		currentUser: string,
		userImages: { [key: string]: string }
	) {
		this.currentUser = currentUser;
		this.userImages = userImages;
		this.collaborativeEditingHandler = new CollaborativeEditingHandler(viewer, currentUser);
	}

	public async loadFromServer(fileName?: string): Promise<string> {
		const roomName: string = this.getRoomName();
		this.currentRoomName = roomName;
		const response: Response = await fetch(`${this.serviceUrl}api/CollaborativeEditing/ImportFile`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				roomName: roomName,
				fileName: fileName || 'PDF Succinctly.pdf',
				currentUser: this.currentUser
			})
		});
		if (!response.ok) {
			throw new Error(`Failed to join collaboration room: ${response.statusText}`);
		}
		await this.open(await response.text(), roomName);
		return roomName;
	}

	public async open(responseText: string, roomName: string): Promise<void> {
		const data: any = JSON.parse(responseText);
		const version: number = data.version || data.currentVersion || 0;
		this.pendingOperations = data.operations || [];
		this.collaborativeEditingHandler.updateRoomInfo(
			roomName,
			version,
			`${this.serviceUrl}api/CollaborativeEditing/`
		);
	}

	public updatePendingOperations(): void {
		this.pendingOperations.forEach((operation: any) => {
			this.collaborativeEditingHandler.applyRemoteAction(operation.type, operation);
		});
		this.pendingOperations = [];
	}

	public async sendActionToServer(operations: any[]): Promise<void> {
		if (operations && operations.length > 0) {
			await this.collaborativeEditingHandler.sendActionToServer(operations);
		}
	}

	public applyRemoteAction(action: string, data: ICollaborationActionData): void {
		const payload: any = (data as any).payload;
		if (action === 'addUser') {
			const users: any[] = Array.isArray(payload) ? payload : [payload];
			users.filter((user: any) => !!user).forEach((user: any) => {
				user.image = this.userImages[user.currentUser];
			});
		} else if (action === 'connectionId') {
			(data as any).payload = { payload: payload, image: this.userImages[this.currentUser] || '' };
		}
		this.collaborativeEditingHandler.applyRemoteAction(action, (data as any).payload);
	}

	private getRoomName(): string {
		const hash: string = window.location.hash;
		const queryIndex: number = hash.indexOf('?');
		const hashParams: URLSearchParams = new URLSearchParams(
			queryIndex > -1 ? hash.substring(queryIndex + 1) : ''
		);
		let roomId: string = hashParams.get('id') || new URLSearchParams(window.location.search).get('id') || '';
		if (!roomId) {
			roomId = Math.random().toString(32).slice(2);
			hashParams.set('id', roomId);
			const route: string = queryIndex > -1 ? hash.substring(0, queryIndex) : hash;
			window.history.replaceState({}, '', `${route}?${hashParams.toString()}`);
		}
		this.rememberRoomId(roomId);
		return roomId;
	}

	private rememberRoomId(roomId: string): void {
		try {
			const rawValue: string | null = window.localStorage.getItem(PdfViewerAdapter.activeRoomIdsStorageKey);
			const roomIds: string[] = rawValue ? JSON.parse(rawValue) : [];
			if (roomIds.indexOf(roomId) === -1) {
				roomIds.push(roomId);
				window.localStorage.setItem(PdfViewerAdapter.activeRoomIdsStorageKey, JSON.stringify(roomIds));
			}
		} catch (error) {
		}
	}
}

PdfViewer.Inject(Toolbar, Magnification, Navigation, LinkAnnotation, BookmarkView, ThumbnailView,
	Print, TextSelection, TextSearch, Annotation, FormFields, FormDesigner, PageOrganizer);

(window as any).default = (): void => {
	loadCultureFiles();
	let isDocumentLoaded: boolean = false;
	let pageOrganizerSettings: PageOrganizerSettingsModel = { showImageZoomingSlider: true };
	const currentUser: string = collaborativeEditingData.userList[
		Math.floor(Math.random() * collaborativeEditingData.userList.length)
	];
	const viewer: PdfViewer = new PdfViewer({
		documentPath: 'https://cdn.syncfusion.com/content/pdf/pdf-succinctly.pdf',
		resourceUrl: 'https://cdn.syncfusion.com/ej2/23.2.6/dist/ej2-pdfviewer-lib',
		enableCollaborativeEditing: true,
		pageOrganizerSettings: pageOrganizerSettings,
		toolbarSettings: {
			showTooltip: true,
			toolbarItems: ['OpenOption', 'UndoRedoTool', 'PageNavigationTool', 'MagnificationTool',
				'PanTool', 'SelectionTool', 'CommentTool', 'SubmitForm', 'AnnotationEditTool',
				'RedactionEditTool', 'FormDesignerEditTool', 'SearchOption', 'PrintOption', 'DownloadOption']
		},
        height : 'calc(100vh - 230px)'
	});
	const adapter: PdfViewerAdapter = new PdfViewerAdapter(
		viewer,
		collaborativeEditingData.serviceUrl,
		currentUser,
		collaborativeEditingData.userImages
	);
	const client: CollaborationClient = new CollaborationClient(adapter, {
		serviceUrl: collaborativeEditingData.serviceUrl,
		connectionType: 'websocket',
		currentUser: currentUser,
		onUserJoined: (user: any) => { console.log('User Joined', user); },
		onUserLeft: (user: any) => { console.log('User Left', user); }
	});

	viewer.resourcesLoaded = async (): Promise<void> => {
		if (isDocumentLoaded) {
			return;
		}
		isDocumentLoaded = true;
		try {
			const roomName: string = await adapter.loadFromServer('PDF Succinctly.pdf');
			await client.joinRoomAsync(roomName);
			const response: Response = await fetch(
				`${collaborativeEditingData.serviceUrl}api/CollaborativeEditing/GetPDFDocument?roomName=${encodeURIComponent(roomName)}`
			);
			const result: any = await response.json();
			if (!response.ok || !result.success) {
				throw new Error(result.error || `${response.status} ${response.statusText}`);
			}
			const binaryString: string = atob(result.content);
			const bytes: Uint8Array = new Uint8Array(binaryString.length);
			for (let index: number = 0; index < binaryString.length; index++) {
				bytes[index] = binaryString.charCodeAt(index);
			}
			viewer.load(bytes, '');
		} catch (error) {
			console.error('[CollaborativeEditing] Error during collaboration initialization:', error);
		}
	};
	viewer.documentLoad = (): void => {
		adapter.updatePendingOperations();
	};

	viewer.documentChanged = (args: any): void => {
		let operations: any[] = [];
		if ('annotationId' in args) {
			operations = args.action ? [{ action: args.action, annotation: args.annotationId, type: 'annotation', isRedacted: args.isRedacted }]
				: [{ type: 'removeUser', client: client }];
		} else if ('formField' in args) {
			operations = [{ action: args.action, formField: args.formField, type: 'formField' }];
		} else if ('fieldName' in args) {
			operations = [{ action: 'formFieldUpdate', data: args, type: 'formField' }];
		} else if ('organizePageActions' in args) {
			const actionDetails: any = typeof args.organizePageActions === 'string' ? JSON.parse(args.organizePageActions) : args.organizePageActions;
			const action: string = Array.isArray(actionDetails) ? actionDetails[0] && actionDetails[0].action : actionDetails && actionDetails.action;
			if (args.savedDocument === null && action === 'applyCancelled') {
				operations = [{ type: 'removeUser', client: client, currentUser: currentUser }];
			} else if (args.savedDocument !== null && action && action !== 'applyCancelled') {
				operations = [{ action: 'pageOrganizerUpdate', data: args.organizePageActions, type: 'pageOrganizer' }];
			}
		}
		if (operations.length > 0) {
			adapter.sendActionToServer(operations).catch((error: Error) => console.error('[CollaborativeEditing] Error sending operation:', error));
		}
	};
	const copyFeedback: HTMLElement = document.getElementById('copyFeedback') as HTMLElement;
	const copyUrl = async (): Promise<void> => {
		await navigator.clipboard.writeText(window.location.href);
		copyFeedback.textContent = 'URL copied to clipboard';
		window.setTimeout(() => { copyFeedback.textContent = ''; }, 3000);
	};
	document.getElementById('shareWithFriend').addEventListener('click', async () => {
		try {
			if (navigator.share) {
				await navigator.share({ title: document.title || 'Collaborative PDF Editing', url: window.location.href });
			} else {
				await copyUrl();
			}
		} catch (error) {
			console.error('[CollaborativeEditing] Share failed:', error);
		}
	});
	document.getElementById('copyUrl').addEventListener('click', async () => {
		try {
			await copyUrl();
		} catch (error) {
			console.error('[CollaborativeEditing] Copy failed:', error);
		}
	});
	viewer.appendTo('#pdfViewer');
};
