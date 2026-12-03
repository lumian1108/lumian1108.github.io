const passkeysAvailable = window.isSecureContext
    && typeof window.PublicKeyCredential === 'function'
    && typeof navigator.credentials?.create === 'function'
    && typeof navigator.credentials?.get === 'function';

function decodeBase64Url(value) {
    const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
    return Uint8Array.from(atob(base64), character => character.charCodeAt(0));
}

function encodeBase64Url(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeCredentialId(descriptor) {
    return { ...descriptor, id: decodeBase64Url(descriptor.id) };
}

function registrationOptions(options) {
    return {
        ...options,
        challenge: decodeBase64Url(options.challenge),
        user: { ...options.user, id: decodeBase64Url(options.user.id) },
        excludeCredentials: options.excludeCredentials?.map(decodeCredentialId)
    };
}

function loginOptions(options) {
    return {
        ...options,
        challenge: decodeBase64Url(options.challenge),
        allowCredentials: options.allowCredentials?.map(decodeCredentialId)
    };
}

function serializeCredential(credential, registering) {
    const response = credential.response;
    const clientDataJSON = encodeBase64Url(response.clientDataJSON);
    return {
        id: credential.id,
        rawId: encodeBase64Url(credential.rawId),
        type: credential.type,
        clientExtensionResults: credential.getClientExtensionResults(),
        response: registering ? {
            clientDataJSON,
            attestationObject: encodeBase64Url(response.attestationObject),
            transports: response.getTransports?.()
        } : {
            clientDataJSON,
            authenticatorData: encodeBase64Url(response.authenticatorData),
            signature: encodeBase64Url(response.signature),
            userHandle: response.userHandle === null ? undefined : encodeBase64Url(response.userHandle)
        }
    };
}

if (passkeysAvailable) {
    const auth = firebase.auth();
    const functions = firebase.app().functions('asia-northeast3');
    const login = document.getElementById('adminPasskeyLogin');
    const settings = document.getElementById('adminPasskeySettings');
    const register = document.getElementById('adminPasskeyRegister');
    const loginMessage = document.getElementById('adminLoginMessage');
    const registerMessage = document.getElementById('adminPasskeyMessage');
    const passwordButton = document.getElementById('adminLoginButton');

    const call = async (name, data) => (await functions.httpsCallable(name)(data)).data;

    auth.onAuthStateChanged(user => {
        login.hidden = Boolean(user);
        settings.hidden = !user;
    });

    login.addEventListener('click', async () => {
        if (passwordButton.disabled) return;
        login.disabled = true;
        passwordButton.disabled = true;
        loginMessage.textContent = '기기에서 지문이나 얼굴을 확인해 주세요.';
        try {
            const challenge = await call('beginAdminPasskeyLogin');
            const response = await navigator.credentials.get({
                publicKey: loginOptions(challenge.options)
            });
            const { token } = await call('finishAdminPasskeyLogin', {
                id: challenge.id, response: serializeCredential(response, false)
            });
            await auth.setPersistence(firebase.auth.Auth.Persistence.SESSION);
            await auth.signInWithCustomToken(token);
        } catch (error) {
            passwordButton.disabled = false;
            loginMessage.textContent = error.name === 'NotAllowedError'
                ? '기기 확인이 끝나지 않았습니다. 다시 시도하거나 비밀번호로 로그인해 주세요.'
                : '지문·얼굴로 로그인할 수 없습니다. 비밀번호로 로그인해 주세요.';
        } finally {
            login.disabled = false;
        }
    });

    register.addEventListener('click', async () => {
        register.disabled = true;
        registerMessage.textContent = '기기의 안내에 따라 등록해 주세요.';
        try {
            const challenge = await call('beginAdminPasskeyRegistration');
            const response = await navigator.credentials.create({
                publicKey: registrationOptions(challenge.options)
            });
            await call('finishAdminPasskeyRegistration', {
                id: challenge.id, response: serializeCredential(response, true)
            });
            registerMessage.textContent = '등록했습니다. 다음 로그인에서 지문·얼굴 버튼을 눌러 주세요.';
        } catch (error) {
            registerMessage.textContent = error.code === 'functions/failed-precondition'
                ? '다시 비밀번호로 로그인한 뒤 바로 등록해 주세요.'
                : '등록하지 못했습니다. 기기 설정을 확인하고 다시 시도해 주세요.';
        } finally {
            register.disabled = false;
        }
    });
}
