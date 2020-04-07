
const admin = require('firebase-admin');
const firebase = require("firebase");

const configFile = '../../config.json'
let config = {firebaseAdmin:null}
try {
  config = require(configFile);
} catch(error) {
  console.log('Loading configuration error: ', error);
  return;
}

const fridgeConfig = config.fridge;

admin.initializeApp({
  credential: admin.credential.cert(config.firebaseAdmin)
});
let db = admin.firestore();

class ToFirebase {

  /*
   * Updates the tag inside frigou
   */
  static tagToDatabse(tag) {
    try {
      let frigoRef = db.collection('frigo').doc(fridgeConfig.id);
      let product = frigoRef.collection('products').doc(tag);

      let setProduct = product.set({
        'tag': tag,
        'lastRead': new Date()
      }, {merge: true});
    } catch (err) {
      console.log(err);
    }
  }

  /*
   * Register a fridge
   */
  static registerFridge() {
    try {
      let frigoRef = db.collection('frigo').doc(fridgeConfig.id);
      let setProduct = frigoRef.set({
        'id': fridgeConfig.id,
        'lastUpdate': new Date()
      }, {merge: true});
    } catch (err) {
      console.log(err);
    }
  }

}

module.exports = ToFirebase;
