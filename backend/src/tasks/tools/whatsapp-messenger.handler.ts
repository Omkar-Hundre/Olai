import { TaskHandler, TaskContext, TaskResponse } from '../index';
import { logger } from '../../utils/logger';
import axios from 'axios';
import path from 'path';
import fs from 'fs';
import { resolveFilePath } from '../../utils/fileResolver';
import { triggerService } from '../../services/trigger.service';

/**
 * WhatsApp Messenger Handler
 *
 * Bridges the OLAI Playground node to the LLM_NOAPI_Automation WhatsApp plugin.
 * Sends REST requests to http://localhost:6547/v1/execute
 */
export class WhatsappMessengerHandler extends TaskHandler {
  readonly type = 'tools.whatsapp-messenger';

  private readonly AUTOMATION_URL = 'http://localhost:6547/v1/execute';

  async handle(payload: any, context: TaskContext): Promise<TaskResponse<any>> {
    const startTime = this.startTime();

    try {
      const settings = payload.settings || {};
      const action = settings.action || 'send_message';
      let contacts: string[] = [];
      const contactVal = settings.contact;
      if (Array.isArray(contactVal)) {
        contacts = contactVal.map((c: any) => String(c).trim()).filter(Boolean);
      } else if (contactVal !== undefined && contactVal !== null && contactVal !== '') {
        // Handle single string or numeric contact
        const contactStr = String(contactVal).trim();
        // Fallback for comma separated
        contacts = contactStr.split(',').map((c: string) => c.trim()).filter(Boolean);
      }

      const messageText = settings.messageText || payload.text || '';
      const messageLimit = settings.messageLimit || 20;
      const audioDuration = settings.audioDuration || 3000;

      // ─── Execute the automation ──────────
      logger.info(`[Whatsapp] Start: action=${action}, contacts=${contacts.length}, files=${payload.files?.length || 0}`);

      const files = payload.files || [];
      const results: any[] = [];
      let lastResult: any = null;

      // Helper to execute a single automation call
      const runCall = async (autoPayload: any) => {
        const response = await axios.post(this.AUTOMATION_URL, autoPayload, {
          headers: { 'Content-Type': 'application/json' },
          timeout: 60000,
        });
        return response.data;
      };

      // Helper to save base64 to temp file
      const saveTempFile = (file: any, id: string) => {
        const tempDir = path.join(process.cwd(), 'temp');
        if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
        const filePath = path.join(tempDir, `wa_${id}_${file.name || 'file'}`);
        const buffer = Buffer.from(file.base64, 'base64');
        fs.writeFileSync(filePath, buffer);
        return filePath;
      };


      if (!contacts.length && action !== 'get_chats' && action !== 'get_unread' && action !== 'get_contacts' && action !== 'sync_contacts') {
        throw new Error(`Contact is required for action: ${action}`);
      }

      // If we are sending to multiple contacts, we loop over the contacts
      const isSendAction = ['send_message', 'send_file', 'send_audio'].includes(action);
      const executionContacts = isSendAction ? contacts : (contacts.length > 0 ? [contacts[0]] : [null]);

      for (const contact of executionContacts) {
        if ((action === 'send_message' || action === 'send_file') && files.length > 0) {
          if (!contact) continue; // Safety check
          // Handle Send Message/File with multiple attachments
          for (let i = 0; i < files.length; i++) {
            const file = files[i];
            const filePath = file.filePath || file.path || resolveFilePath(file, '[Whatsapp]') || saveTempFile(file, `${context.requestId}_${contact}_${i}`);

            const filePayload = {
              automation: 'whatsapp',
              action: 'send_file',
              payload: {
                to: contact,
                filePath,
                caption: i === 0 ? messageText : undefined,
              },
            };

            logger.info(`[Whatsapp] Sending file ${i + 1}/${files.length} to ${contact}: ${file.name}`);
            lastResult = await runCall(filePayload);

            // Loop Prevention: Mark sent file as Bot Reply
            if (lastResult?.success && lastResult?.data?.msgId && contact) {
              triggerService.markBotReplyByContact(contact, lastResult.data.msgId);
            }

            if (!lastResult.success) {
              logger.error(`Failed to send file ${i + 1} to ${contact}: ${lastResult.error || 'Unknown error'}`);
              if (executionContacts.length === 1) {
                throw new Error(`Failed to send file ${i + 1}: ${lastResult.error || 'Unknown error'}`);
              }
            }
          }
          results.push({ contact, success: lastResult?.success, error: lastResult?.error });
        } else {
          // Standard action (no files or not a send action)
          const automationPayload: any = {
            automation: 'whatsapp',
            action,
            payload: {},
          };

          switch (action) {
            case 'send_message':
              if (!contact) throw new Error('Contact is required for send_message');
              automationPayload.payload = { to: contact, text: messageText };
              break;
            case 'send_file':
              throw new Error('No files provided for send_file');
            case 'send_audio':
              if (!contact) throw new Error('Contact is required for send_audio');
              automationPayload.payload = { to: contact, durationMs: audioDuration };
              break;
            case 'get_messages':
              if (!contact) throw new Error('Contact is required for get_messages');
              automationPayload.payload = { contact, limit: messageLimit };
              break;
            case 'search_contact':
              automationPayload.payload = { query: contact || messageText };
              break;
            case 'mark_read':
              if (!contact) throw new Error('Contact is required for mark_read');
              automationPayload.payload = { contact };
              break;
            case 'reply_message':
              if (!contact) throw new Error('Contact is required for reply_message');
              automationPayload.payload = { contact, text: messageText };
              break;
            case 'get_chats':
            case 'get_unread':
            case 'get_contacts':
            case 'sync_contacts':
              break;
          }

          logger.info(`[Whatsapp] Calling automation: action=${action}${contact ? `, contact=${contact}` : ''}`);
          lastResult = await runCall(automationPayload);
          
          // Loop Prevention: Mark sent message as Bot Reply
          if (lastResult?.success && lastResult?.data?.msgId && contact) {
            triggerService.markBotReplyByContact(contact, lastResult.data.msgId);
          }

          results.push({ contact, success: lastResult?.success, error: lastResult?.error, data: lastResult?.data });
        }
      }

      const isSuccess = results.length > 0 ? results.some(r => r.success) : lastResult?.success !== false;

      // For get_messages, read any extracted media files and include base64 data
      const extractedFiles: any[] = [];
      if (action === 'get_messages' && lastResult?.data?.messages) {
        for (const msg of lastResult.data.messages) {
          if (msg.mediaFile && typeof msg.mediaFile === 'string' && fs.existsSync(msg.mediaFile)) {
            try {
              const fileBuffer = fs.readFileSync(msg.mediaFile);
              const fileName = path.basename(msg.mediaFile);
              const ext = path.extname(fileName).toLowerCase();
              const mimeType = ext === '.ogg' ? 'audio/ogg' :
                              ext === '.mp3' ? 'audio/mpeg' :
                              ext === '.wav' ? 'audio/wav' :
                              ext === '.m4a' ? 'audio/mp4' :
                              ext === '.mp4' ? 'video/mp4' :
                              ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' :
                              ext === '.png' ? 'image/png' :
                              'application/octet-stream';

              extractedFiles.push({
                name: fileName,
                type: mimeType,
                base64: fileBuffer.toString('base64'),
                size: fileBuffer.length,
                filePath: msg.mediaFile,
                url: `/api/static/audio/${fileName}`
              });

              // Copy to temp/audio so it's accessible via static file serving
              const audioDir = path.join(process.cwd(), 'temp', 'audio');
              if (!fs.existsSync(audioDir)) fs.mkdirSync(audioDir, { recursive: true });
              const destPath = path.join(audioDir, fileName);
              if (!fs.existsSync(destPath)) fs.copyFileSync(msg.mediaFile, destPath);

              logger.info(`[Whatsapp] Extracted media file: ${fileName} (${fileBuffer.length} bytes)`);
            } catch (fileErr: any) {
              logger.error(`[Whatsapp] Failed to read media file ${msg.mediaFile}: ${fileErr.message}`);
            }
          }
        }
      }

      return {
        success: isSuccess,
        data: {
          result: executionContacts.length > 1 ? results : (lastResult?.data || lastResult),
          messages: lastResult?.data?.messages || lastResult?.data?.chats || null,
          action,
          contacts: executionContacts,
          filesSent: files.length,
        },
        files: extractedFiles,
        executionTime: this.endTime(startTime),
      };
    } catch (error: any) {
      const apiError = error.response?.data?.error || error.message;
      logger.error(`[Whatsapp] Error: ${apiError}`);
      return {
        success: false,
        error: apiError,
        executionTime: this.endTime(startTime),
      };
    }
  }
}
