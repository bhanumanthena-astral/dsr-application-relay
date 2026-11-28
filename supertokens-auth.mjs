import express from 'express';
import SuperTokens from 'supertokens-node';
import EmailPassword from 'supertokens-node/recipe/emailpassword';
import Session from 'supertokens-node/recipe/session';
import ThirdParty from 'supertokens-node/recipe/thirdparty';
import Google from 'supertokens-node/lib/build/recipe/thirdparty/providers/google';
import Passwordless from 'supertokens-node/recipe/passwordless';
import expressFramework from 'supertokens-node/framework/express';
const {middleware,errorHandler,wrapRequest,wrapResponse}=expressFramework;

export function createSuperTokensAuth(){
 const uri=process.env.SUPERTOKENS_CONNECTION_URI,apiKey=process.env.SUPERTOKENS_API_KEY;
 if(!uri&&!apiKey)return null;
 if(!uri||!apiKey)throw new Error('Both SuperTokens connection URI and API key are required.');
 const origin=process.env.RELAY_PUBLIC_ORIGIN||'http://127.0.0.1:4173';
 const google=!!(process.env.GOOGLE_OAUTH_CLIENT_ID&&process.env.GOOGLE_OAUTH_CLIENT_SECRET);
 const emailOtp=process.env.RELAY_EMAIL_OTP_ENABLED==='1';
 const phoneOtp=process.env.RELAY_PHONE_OTP_ENABLED==='1';
 const recipes=[EmailPassword.init({override:{apis:original=>({...original,signUpPOST:undefined})}}),Session.init({cookieSameSite:'strict',cookieSecure:origin.startsWith('https://'),antiCsrf:'VIA_CUSTOM_HEADER',getTokenTransferMethod:()=> 'cookie'})];
 if(google)recipes.push(ThirdParty.init({signInAndUpFeature:{providers:[Google({config:{thirdPartyId:'google',clients:[{clientId:process.env.GOOGLE_OAUTH_CLIENT_ID,clientSecret:process.env.GOOGLE_OAUTH_CLIENT_SECRET}]}})]}}));
 if(emailOtp||phoneOtp)recipes.push(Passwordless.init({contactMethod:emailOtp&&phoneOtp?'EMAIL_OR_PHONE':emailOtp?'EMAIL':'PHONE',flowType:'USER_INPUT_CODE'}));
 SuperTokens.init({framework:'express',supertokens:{connectionURI:uri,apiKey},appInfo:{appName:'Relay',apiDomain:origin,websiteDomain:origin,apiBasePath:'/auth',websiteBasePath:'/auth'},recipeList:recipes});
 const app=express();app.use(express.json({limit:'1mb'}));app.use(express.urlencoded({extended:false}));app.use(middleware());app.use(errorHandler());
 return {app,EmailPassword,Session,SuperTokens,wrapRequest,wrapResponse,features:{google,emailOtp,phoneOtp}};
}
