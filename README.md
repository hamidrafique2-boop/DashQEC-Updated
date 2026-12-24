# DashQEC 2.2

Chrome extension for filling Air University QEC evaluations using your chosen ratings and comments.

## Install locally

1. On GitHub, select **Code > Download ZIP**, then extract the ZIP into a folder.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Disable any older DashQEC installation to avoid conflicts.
4. Select **Load unpacked** and choose the extracted folder containing `manifest.json`.
5. Sign in to the [QEC portal](https://portals.au.edu.pk/QEC/student-perfomas.aspx) and open DashQEC.

## Fill and review

Select the relevant forms and a rating. Each form includes editable example feedback in its dropdown. Choose an example that reflects your experience or write your own. Teacher and Course each require three comments. Online requires one instructor comment. Each comment must fit within 100 characters, including any expanded `{name}`.

Leave batch submission off and select **Fill for review**. Check the filled answers on the portal and submit manually when ready.

## Batch mode

Select only the category or categories you want, configure the feedback, then enable **Enable batch submission** and select **Start batch submission**. This submits evaluations automatically using those settings. For example, selecting Teacher alone processes the remaining teacher evaluations. Review the settings carefully before starting.

Under **Per-item exceptions**, use the exact dropdown name to change a rating or feedback. Check **Skip this item** to exclude it from a batch. A teacher exclusion applies to all courses for that teacher. **Load names from portal** can populate name suggestions while signed in.

The extension stops if it cannot verify that the submitted item disappeared from the portal's available options, or if a required control is missing. Check the portal before restarting. Batch submission was not tested against the live portal.

## Testing

The Teacher, Course and Online forms were checked in Chrome in review-only mode. Ratings and the new comment fields were populated. No evaluations were submitted during testing.

Run the local tests with `node --test tests/*.test.js`.

Originally based on [DashQEC](https://github.com/5h3rd1l/DashQEC).

