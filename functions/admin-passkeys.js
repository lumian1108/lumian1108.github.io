import { randomBytes } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getDatabase } from 'firebase-admin/database';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import {
    generateAuthenticationOptions,
    generateRegistrationOptions,
    verifyAuthenticationResponse,
    verifyRegistrationResponse
} from '@simplewebauthn/server';

initializeApp();
const rpID = 'lumian1108.github.io';
const origin = 'https://' + rpID;
const options = { cors: [origin], region: 'asia-northeast3', maxInstances: 3 };
const ttl = 5 * 60 * 1000;

async function requireAdmin(uid) {
    if (!uid || (await getDatabase().ref('adminAccess').child(uid).get()).val() !== true) {
        throw new HttpsError('permission-denied', 'Administrator access required.');
    }
}

async function requireEnrollment(request) {
    const uid = request.auth?.uid;
    const token = request.auth?.token;
    await requireAdmin(uid);
    if (token?.firebase?.sign_in_provider !== 'password'
        || !Number.isFinite(token.auth_time)
        || Date.now() - token.auth_time * 1000 > ttl) {
        throw new HttpsError('failed-precondition', 'Sign in with your password again.');
    }
    return uid;
}

const challenges = () => getFirestore().collection('adminPasskeyChallenges');
const credentials = () => getFirestore().collection('adminPasskeys');

async function issueChallenge(mode, credentialOptions, uid = null) {
    const id = randomBytes(32).toString('base64url');
    await challenges().doc(id).create({
        mode, uid, challenge: credentialOptions.challenge, expiresAt: Timestamp.fromMillis(Date.now() + ttl)
    });
    return { id, options: credentialOptions };
}

async function consumeChallenge(data, mode, uid = null) {
    if (typeof data?.id !== 'string' || !/^[\w-]{43}$/.test(data.id) || !data.response) {
        throw new HttpsError('invalid-argument', 'Invalid passkey request.');
    }
    const ref = challenges().doc(data.id);
    return getFirestore().runTransaction(async transaction => {
        const saved = (await transaction.get(ref)).data();
        if (!saved || saved.mode !== mode || saved.uid !== uid || saved.expiresAt.toMillis() <= Date.now()) {
            throw new HttpsError('failed-precondition', 'Start passkey verification again.');
        }
        transaction.delete(ref);
        return saved.challenge;
    });
}

export const beginAdminPasskeyRegistration = onCall(options, async request => {
    const uid = await requireEnrollment(request);
    const user = await getAuth().getUser(uid);
    const existing = await credentials().where('uid', '==', uid).get();
    const registration = await generateRegistrationOptions({
        rpName: 'LUMIAN 관리자',
        rpID,
        userName: user.email || uid,
        userID: Buffer.from(uid, 'utf8'),
        attestationType: 'none',
        excludeCredentials: existing.docs.map(doc => ({ id: doc.id })),
        authenticatorSelection: {
            authenticatorAttachment: 'platform',
            residentKey: 'required',
            userVerification: 'required'
        }
    });
    return issueChallenge('register', registration, uid);
});

export const finishAdminPasskeyRegistration = onCall(options, async request => {
    const uid = await requireEnrollment(request);
    const expectedChallenge = await consumeChallenge(request.data, 'register', uid);
    const result = await verifyRegistrationResponse({
        response: request.data.response, expectedChallenge, expectedOrigin: origin,
        expectedRPID: rpID, requireUserVerification: true
    });
    if (!result.verified) throw new HttpsError('permission-denied', 'Passkey verification failed.');
    const { credential } = result.registrationInfo;
    await requireAdmin(uid);
    await credentials().doc(credential.id).create({
        uid, publicKey: Buffer.from(credential.publicKey).toString('base64url'),
        counter: credential.counter
    });
    return { registered: true };
});

export const beginAdminPasskeyLogin = onCall(options, async () => {
    const authentication = await generateAuthenticationOptions({ rpID, userVerification: 'required' });
    return issueChallenge('login', authentication);
});

export const finishAdminPasskeyLogin = onCall(options, async request => {
    const expectedChallenge = await consumeChallenge(request.data, 'login');
    const response = request.data.response;
    if (typeof response.id !== 'string' || !/^[\w-]{1,1400}$/.test(response.id)) {
        throw new HttpsError('permission-denied', 'Passkey verification failed.');
    }
    const ref = credentials().doc(response.id);
    const uid = await getFirestore().runTransaction(async transaction => {
        const saved = (await transaction.get(ref)).data();
        if (!saved) throw new HttpsError('permission-denied', 'Passkey verification failed.');
        if (response.response?.userHandle !== Buffer.from(saved.uid).toString('base64url')) {
            throw new HttpsError('permission-denied', 'Passkey verification failed.');
        }
        const result = await verifyAuthenticationResponse({
            response, expectedChallenge, expectedOrigin: origin, expectedRPID: rpID,
            requireUserVerification: true,
            credential: {
                id: ref.id, publicKey: Buffer.from(saved.publicKey, 'base64url'), counter: saved.counter
            }
        });
        if (!result.verified) throw new HttpsError('permission-denied', 'Passkey verification failed.');
        transaction.update(ref, { counter: result.authenticationInfo.newCounter });
        return saved.uid;
    });

    await requireAdmin(uid);
    if ((await getAuth().getUser(uid)).disabled) {
        throw new HttpsError('permission-denied', 'Administrator access required.');
    }
    return { token: await getAuth().createCustomToken(uid) };
});
