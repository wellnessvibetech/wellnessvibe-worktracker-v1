/**
 * Web app entry point.
 */

function doGet() {
  var user = getCurrentUser_();
  var template;
  if (user.inactive) {
    template = HtmlService.createTemplateFromFile('denied');
    template.email = user.email;
  } else {
    template = HtmlService.createTemplateFromFile('index');
  }
  return template
    .evaluate()
    .setTitle(APP_NAME)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Used by the HTML templates: <?!= include_('styles') ?> */
function include_(name) {
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}
