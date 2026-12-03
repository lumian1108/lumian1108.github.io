const credential = window.PublicKeyCredential;
const passkeysAvailable = window.isSecureContext
    && typeof credential?.parseCreationOptionsFromJSON === 'function'
    && typeof credential?.parseRequestOptionsFromJSON === 'function'
    && typeof credential?.prototype.toJSON === 'function';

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
                publicKey: credential.parseRequestOptionsFromJSON(challenge.options)
            });
            const { token } = await call('finishAdminPasskeyLogin', {
                id: challenge.id, response: response.toJSON()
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
                publicKey: credential.parseCreationOptionsFromJSON(challenge.options)
            });
            await call('finishAdminPasskeyRegistration', {
                id: challenge.id, response: response.toJSON()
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
